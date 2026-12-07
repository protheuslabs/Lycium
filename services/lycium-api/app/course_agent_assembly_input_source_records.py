from __future__ import annotations
import json
import re
from typing import Any, Callable
from app.course_agent_contract import normalize_course
from app.course_agent_providers import call_agent_model
from app.course_agent_response import extract_message_content, json_from_model_text
from app.course_agent_types import CourseAgentError
from app.course_source_packet_mapping import source_records_from_inputs


CourseGenerationCheckpoint = Callable[[dict[str, Any]], None]


def _input_source_records(
    source_urls: list[str] | None,
    course_title: str,
    *,
    source_documents: list[dict[str, Any]] | None = None,
    source_corpus_synthesis: dict[str, Any] | None = None,
) -> list[dict[str, object]]:
    return source_records_from_inputs(
        source_urls,
        course_title,
        source_documents=source_documents,
        source_corpus_synthesis=source_corpus_synthesis,
    )


def _merge_input_sources(course: dict, source_urls: list[str] | None) -> dict:
    input_records = _input_source_records(source_urls, str(course.get("title") or "Generated course"))
    if not input_records:
        return course

    existing_records = course.get("sourceRecords")
    records = existing_records if isinstance(existing_records, list) else []
    existing_ids = {str(record.get("id")) for record in records if isinstance(record, dict) and record.get("id")}
    merged_records = [*records, *[record for record in input_records if str(record["id"]) not in existing_ids]]
    source_ids = [source_id for source_id in course.get("sourceIds", []) if isinstance(source_id, str)]
    merged_source_ids = list(dict.fromkeys([*source_ids, *[str(record["id"]) for record in input_records]]))
    return {**course, "sourceRecords": merged_records, "sourceIds": merged_source_ids}


def _model_json(
    *,
    provider: dict,
    api_key: str,
    adapter: str,
    model: str,
    messages: list[dict[str, str]],
    stage: str,
    timeout_seconds: float | None = None,
) -> tuple[dict, dict]:
    try:
        response = call_agent_model(provider, api_key, messages, model, timeout_seconds=timeout_seconds)
        return json_from_model_text(extract_message_content(response, adapter)), response
    except CourseAgentError as exc:
        raise CourseAgentError(
            str(exc),
            trace={"failed_stage": stage, **getattr(exc, "trace", {})},
        ) from exc
    except ValueError as exc:
        raise CourseAgentError(
            f"LLM response could not be parsed as course JSON: {exc}",
            trace={"failed_stage": stage},
        ) from exc


def _base_agent_trace(
    *,
    provider: dict,
    adapter: str,
    selected_model: str,
    model_capability: dict,
    mode: str,
    desired_module_count: int,
    expected_duration_minutes: int | None,
    source_urls: list[str] | None,
) -> dict:
    return {
        "mode": mode,
        "provider": provider.get("id"),
        "provider_label": provider.get("label"),
        "generation_adapter": adapter,
        "model": selected_model,
        "model_capability": model_capability,
        "behavioral_contract": "COURSE_AGENT_CONTRACT.md",
        "desired_module_count": desired_module_count,
        "expected_duration_minutes": expected_duration_minutes,
        "source_urls": source_urls or [],
    }


def _partial_course_from_stages(
    *,
    plan: dict | None,
    source_records: list[dict[str, object]],
    modules: list[dict],
    level: str | None,
    category: str | None = None,
    department: str | None = None,
    course_template: dict | None = None,
) -> dict:
    title = str((plan or {}).get("title") or "Partially generated course")
    source_ids = [str(record["id"]) for record in source_records]
    resolved_department = str(department or (plan or {}).get("department") or "").strip()
    pacing_label = str((plan or {}).get("pacingLabel") or "").strip()
    if pacing_label not in {"Module", "Week"}:
        module_titles = [str(module.get("title") or "") for module in (plan or {}).get("modules", []) if isinstance(module, dict)]
        pacing_label = "Week" if any(title.startswith("Week ") for title in module_titles) else "Module"
    course_payload = {
        "title": title,
        "shortDescription": str((plan or {}).get("shortDescription") or f"A partial generation artifact for {title}."),
        "difficultyLevel": str((plan or {}).get("difficultyLevel") or level or "undergrad"),
        "category": str(category or (plan or {}).get("category") or "interdisciplinary-studies"),
        "tags": (plan or {}).get("tags") if isinstance((plan or {}).get("tags"), list) else [],
        "learningTypes": [],
        "orderMandatory": False,
        "sourceIds": source_ids,
        "sourceRecords": source_records,
        "metadata": {
            "pacingLabel": pacing_label,
            "contentComposition": "independent-artifacts-v1",
            "scope": (plan or {}).get("scope") if isinstance((plan or {}).get("scope"), dict) else {},
            "generationPlan": {
                "status": ["failed_partial_generation"],
                "mode": "staged-llm-agent",
                "planningSource": (plan or {}).get("planningSource"),
            },
        },
        "modules": modules,
    }
    if isinstance((plan or {}).get("sourceOutline"), dict):
        course_payload["metadata"]["courseBuildOutline"] = (plan or {})["sourceOutline"]
    if isinstance(course_template, dict):
        course_payload["metadata"]["courseTemplate"] = course_template
    if isinstance((plan or {}).get("sourceCorpusSynthesis"), dict):
        course_payload["metadata"]["sourceCorpusSynthesis"] = (plan or {})["sourceCorpusSynthesis"]
    if isinstance((plan or {}).get("inputArtifacts"), list):
        course_payload["metadata"]["inputArtifacts"] = (plan or {})["inputArtifacts"]
    if resolved_department:
        course_payload["department"] = resolved_department
    return normalize_course(course_payload)


def _emit_checkpoint(
    on_checkpoint: CourseGenerationCheckpoint | None,
    *,
    trace: dict,
    partial_course: dict | None = None,
) -> None:
    if on_checkpoint is None:
        return
    payload: dict[str, Any] = {"trace": json.loads(json.dumps(trace, default=str))}
    if partial_course is not None:
        payload["partial_course"] = partial_course
    on_checkpoint(payload)


def _module_lesson_titles(module_outline: dict) -> list[str]:
    raw_titles = module_outline.get("lessonTitles")
    titles: list[str] = []
    if isinstance(raw_titles, list):
        for raw_title in raw_titles:
            title = str(raw_title or "").strip()
            lowered = title.lower()
            if not title:
                continue
            if any(marker in lowered for marker in ("quiz", "assessment", "summary", "review")):
                continue
            titles.append(title)
    return titles[:6]


def _strings(value: Any) -> list[str]:
    return [str(item).strip() for item in value if str(item).strip()] if isinstance(value, list) else []


def _unique_strings(values: list[str], *, limit: int | None = None) -> list[str]:
    rows: list[str] = []
    seen: set[str] = set()
    for value in values:
        clean = str(value or "").strip()
        key = clean.lower()
        if not clean or key in seen:
            continue
        rows.append(clean)
        seen.add(key)
        if limit is not None and len(rows) >= limit:
            break
    return rows


def _outline_concepts(outline: dict[str, Any]) -> list[str]:
    return _unique_strings(
        _strings(outline.get("concept_keywords") or outline.get("conceptKeywords") or outline.get("concepts")),
        limit=12,
    )


def _target_section_count(module_outline: dict[str, Any]) -> int:
    policy = module_outline.get("sectionPlanPolicy") if isinstance(module_outline.get("sectionPlanPolicy"), dict) else {}
    raw_value = (
        module_outline.get("targetSectionCount")
        or policy.get("defaultSectionCount")
        or len(_module_lesson_titles(module_outline))
        or 2
    )
    try:
        return max(1, min(6, int(raw_value)))
    except (TypeError, ValueError):
        return 2


def _human_title(value: str) -> str:
    clean = re.sub(r"[_\\/-]+", " ", str(value or "")).strip()
    clean = re.sub(r"\s+", " ", clean)
    return clean.title() if clean else "Core Concepts"


def _lesson_title_concepts(value: str, *, limit: int = 4) -> list[str]:
    clean = re.sub(r"^\s*module\s+\d+\s*:\s*", "", str(value or ""), flags=re.IGNORECASE)
    clean = re.sub(r"\bintro(?:duction|ductory)?\b", "", clean, flags=re.IGNORECASE)
    parts = [
        re.sub(r"\s+", " ", part).strip(" :-")
        for part in re.split(r",|\band\b|&|/|;", clean, flags=re.IGNORECASE)
    ]
    concepts = [
        part
        for part in parts
        if len(part) > 2 and part.lower() not in {"lesson", "section", "module", "concepts", "practice"}
    ]
    if concepts:
        return _unique_strings(concepts, limit=limit)
    return _unique_strings([clean.strip(" :-")], limit=limit) if clean.strip(" :-") else []


def _source_ids_from_outline(outline: dict | None, fallback_source_ids: list[str]) -> list[str]:
    if not isinstance(outline, dict):
        return list(fallback_source_ids)
    raw_source_ids = outline.get("sourceIds")
    if not isinstance(raw_source_ids, list):
        return list(fallback_source_ids)
    allowed = {str(source_id) for source_id in fallback_source_ids}
    if not allowed:
        return []
    source_ids = [
        str(source_id)
        for source_id in raw_source_ids
        if str(source_id).strip() and str(source_id) in allowed
    ]
    return source_ids or list(fallback_source_ids)
