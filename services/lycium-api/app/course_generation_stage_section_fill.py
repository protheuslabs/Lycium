from __future__ import annotations

import re
import hashlib
import json
from typing import Any
from app.course_agent_assembly import _coerce_generated_section
from app.course_agent_staged_support import _with_generation_outline_metadata
from app.course_block_policy import supports_worked_example
from app.course_generation_stage_registry import SECTION_FILL_CONTRACT
from app.course_generation_stage_support import (
    _items,
    _strings,
    _unique_strings,
    _workflow_result,
    _issue,
    _status_from_issues,
)
from app.course_generation_stage_artifact_validation import (
    _validate_generated_presentation,
    _artifact_only_section_error,
)


def _section_source_ids(section_plan: dict[str, Any], fallback_source_ids: list[str] | None = None) -> list[str]:
    source_ids = _strings(section_plan.get("sourceIds"))
    if fallback_source_ids is None:
        return source_ids
    allowed = {str(source_id) for source_id in fallback_source_ids}
    if not allowed:
        return []
    filtered = [source_id for source_id in source_ids if source_id in allowed]
    return filtered or list(fallback_source_ids)


def _source_ids_from_value(value: Any) -> list[str]:
    source_ids: list[str] = []
    if isinstance(value, dict):
        source_ids.extend(_strings(value.get("sourceIds")))
        for child in value.values():
            source_ids.extend(_source_ids_from_value(child))
    elif isinstance(value, list):
        for child in value:
            source_ids.extend(_source_ids_from_value(child))
    return _unique_strings(source_ids)


def _filter_source_id_refs(value: Any, allowed_source_ids: set[str]) -> Any:
    if isinstance(value, dict):
        filtered: dict[str, Any] = {}
        for key, child in value.items():
            if key == "sourceIds":
                source_ids = [source_id for source_id in _strings(child) if source_id in allowed_source_ids]
                if source_ids:
                    filtered[key] = _unique_strings(source_ids)
                continue
            filtered[key] = _filter_source_id_refs(child, allowed_source_ids)
        return filtered
    if isinstance(value, list):
        return [_filter_source_id_refs(child, allowed_source_ids) for child in value]
    return value


def _strip_source_id_refs(value: Any) -> Any:
    if isinstance(value, dict):
        return {key: _strip_source_id_refs(child) for key, child in value.items() if key != "sourceIds"}
    if isinstance(value, list):
        return [_strip_source_id_refs(child) for child in value]
    return value


def _normalize_concept_text(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()


def _concept_display_name(concept: str) -> str:
    return " ".join(word[:1].upper() + word[1:] for word in concept.split())


def _concept_definition(concept: str) -> str:
    title = _concept_display_name(concept)
    return (
        f"{title} is a specific course idea learners should define clearly, connect to prerequisite ideas, "
        "and apply in a realistic example."
    )


def _lesson_core_text(title: str, concepts: list[str], objective_text: str) -> str:
    concept_names = ", ".join(concepts[:6])
    definitions = " ".join(f"{_concept_display_name(concept)}: {_concept_definition(concept)}" for concept in concepts[:6])
    return f"{title} focuses on {concept_names}. {objective_text} {definitions}"


def _lesson_worked_example_block(concepts: list[str], source_ids: list[str]) -> dict[str, Any]:
    focus = _concept_display_name(concepts[0]) if concepts else "The Section Concept"
    supporting = _concept_display_name(concepts[1]) if len(concepts) > 1 else "the supporting idea"
    return {
        "type": "workedExample",
        "title": f"Worked example: Apply {focus}",
        "problem": (
            f"A learner is asked to use {focus} in a realistic course task. Decide what information matters, "
            "show the setup, and explain how the result should be checked."
        ),
        "given": [
            f"Primary concept: {focus}",
            f"Supporting concept or constraint: {supporting}",
            "A realistic case with known values, evidence, assumptions, or decision constraints.",
        ],
        "find": [
            f"The correct application of {focus}.",
            "A final answer, classification, decision, or interpretation that can be checked.",
        ],
        "steps": [
            {
                "explanation": f"Name the known quantities, definitions, or evidence that control {focus}.",
                "equation": "knowns + assumptions -> setup",
            },
            {
                "explanation": f"Apply {focus} while accounting for {supporting}.",
                "equation": "setup + method -> result",
            },
            {
                "explanation": "Check whether the result is reasonable before treating it as mastery evidence.",
                "equation": "result check = units/sign/assumption/meaning test",
            },
        ],
        "workedAnswer": f"The answer should state the result and explain how {focus} supports it.",
        "check": "A credible solution names assumptions, uses the right relationship, and checks the result against the problem context.",
        "sourceIds": source_ids,
    }


def _lesson_guided_practice_block(concepts: list[str], source_ids: list[str]) -> dict[str, Any]:
    focus = _concept_display_name(concepts[0]) if concepts else "the section concept"
    supporting = _concept_display_name(concepts[1]) if len(concepts) > 1 else "the supporting idea"
    return {
        "type": "text",
        "heading": "Guided practice",
        "value": (
            f"Apply {focus} by writing a short explanation that names a realistic case, identifies the evidence or example that matters, "
            f"and explains how {supporting} changes the interpretation. End by naming one limitation or unanswered question that would need more support."
        ),
        "sourceIds": source_ids,
    }


def _lesson_practice_text(concepts: list[str]) -> str:
    focus = concepts[0] if concepts else "the section concept"
    return (
        f"Quick check: explain {focus} in one sentence, identify the prior concept it depends on, "
        "then solve or outline a simple example without looking back at the definition."
    )


def _normalize_explicit_source_refs(section: dict[str, Any], raw_section: dict[str, Any], planned_source_ids: list[str]) -> dict[str, Any]:
    allowed = set(planned_source_ids)
    if not allowed:
        return _strip_source_id_refs(section)
    explicit_ids = _source_ids_from_value(raw_section)
    local_ids = _unique_strings(
        [source_id for source_id in explicit_ids if source_id in allowed]
    )
    filtered_section = _filter_source_id_refs(section, set(local_ids))
    section_source_ids = _source_ids_from_value(filtered_section)
    if section_source_ids:
        filtered_section["sourceIds"] = section_source_ids
    else:
        filtered_section.pop("sourceIds", None)
    return filtered_section


def _draft_section_from_plan(
    section_plan: dict[str, Any],
    source_ids: list[str],
    *,
    module_outline: dict[str, Any] | None = None,
) -> dict[str, Any]:
    title = str(section_plan.get("title") or "Lesson")
    coverage_must_teach = _strings(section_plan.get("coverageMustTeach"))
    concepts = _unique_strings(
        [
            *coverage_must_teach,
            *_strings(section_plan.get("conceptKeywords") or section_plan.get("concept_keywords")),
        ],
        limit=8,
    ) or [title]
    objectives = _strings(section_plan.get("learningObjectives") or section_plan.get("learning_objectives"))
    objective_text = objectives[0] if objectives else f"Explain {concepts[0]} in context."
    concept_cards = [
        {
            "type": "conceptCard",
            "title": _concept_display_name(concept),
            "description": _concept_definition(concept),
            "sourceIds": source_ids,
        }
        for concept in concepts[:6]
    ]
    application_block = (
        _lesson_worked_example_block(concepts, source_ids)
        if supports_worked_example(section_plan, module_outline or {}, concepts, objectives)
        else _lesson_guided_practice_block(concepts, source_ids)
    )
    return {
        "id": str(section_plan.get("id") or "generated-section"),
        "title": title,
        "pageType": str(section_plan.get("pageType") or "learn"),
        "sectionType": str(section_plan.get("sectionType") or "lesson"),
        "sourceIds": source_ids,
        "content": [
            {
                "type": "text",
                "heading": "Core explanation",
                "value": _lesson_core_text(title, concepts, objective_text),
                "sourceIds": source_ids,
            },
            application_block,
            {
                "type": "text",
                "heading": "Practice",
                "value": _lesson_practice_text(concepts),
                "sourceIds": source_ids,
            },
            {"type": "heading", "title": "Concepts introduced"},
            *concept_cards,
        ],
    }


def run_section_fill_workflow(
    section_plan: dict[str, Any],
    *,
    planned_section: dict[str, Any] | None = None,
    generated_section: dict[str, Any] | None = None,
    module_outline: dict[str, Any] | None = None,
    fallback_source_ids: list[str] | None = None,
) -> dict[str, Any]:
    source_ids = _section_source_ids(section_plan, fallback_source_ids)
    role = str(section_plan.get("role") or "lesson")
    planned_section_row = planned_section if isinstance(planned_section, dict) else {}
    artifact_only = isinstance(module_outline, dict) and module_outline.get("contentComposition") == "independent-artifacts-v1"
    if artifact_only and not isinstance(generated_section, dict):
        return _workflow_result(
            stage="section_fill_generation",
            contract_version=SECTION_FILL_CONTRACT,
            status="failed",
            issues=[_issue("error", "Artifact-only section fill requires a generated Slideshow V1 document; legacy prose fallback is disabled.", "content")],
            metrics={"contentBlockCount": 0, "plannedSourceIdCount": len(source_ids)},
            artifacts={"sectionPlan": section_plan, "plannedSection": planned_section_row},
        )
    raw_section = (
        generated_section
        if isinstance(generated_section, dict)
        else _draft_section_from_plan(section_plan, source_ids, module_outline=module_outline)
    )
    if planned_section_row and not isinstance(generated_section, dict):
        raw_section = {**planned_section_row, **raw_section}
        raw_section.pop("description", None)
    section = _coerce_generated_section(
        raw_section,
        fallback_id=str(section_plan.get("id") or "generated-section"),
        fallback_title=str(section_plan.get("title") or "Generated section"),
        page_type=str(section_plan.get("pageType") or "learn"),
        section_type=str(section_plan.get("sectionType") or "lesson"),
        source_ids=source_ids,
    )
    if artifact_only:
        section["sectionType"] = "lecture"
    if isinstance(generated_section, dict):
        section = _normalize_explicit_source_refs(section, raw_section, source_ids)
    section = _with_generation_outline_metadata(
        section,
        module_outline=module_outline or {},
        section_outline={
            "id": section_plan.get("id"),
            "title": section_plan.get("title"),
            "description": section_plan.get("description"),
            "concept_keywords": section_plan.get("conceptKeywords"),
            "learning_objectives": section_plan.get("learningObjectives"),
            "planningSource": section_plan.get("planningSource"),
            "assignedCoverageItemIds": section_plan.get("assignedCoverageItemIds"),
            "coverageItemId": section_plan.get("coverageItemId"),
            "coverageMustTeach": section_plan.get("coverageMustTeach"),
        },
        source_ids=source_ids,
        role=role,
    )
    content_blocks = _items(section.get("content"))
    issues: list[dict[str, Any]] = []
    for block in content_blocks:
        if block.get("type") != "slideshow" or "presentationDocument" not in block:
            continue
        error = _validate_generated_presentation(block.get("presentationDocument"))
        if error:
            issues.append(_issue("error", error, "presentationDocument"))
            continue
        snapshot = block["presentationDocument"]
        canonical = json.dumps(snapshot, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        block["presentationRef"] = f"lycium-presentation-sha256:{hashlib.sha256(canonical.encode('utf-8')).hexdigest()}"
        block["presentationVersion"] = 1
        block.setdefault("title", snapshot["title"])
    if not content_blocks:
        issues.append(_issue("error", "Section fill produced no content blocks.", "content"))
    if not artifact_only and role == "lesson" and not any(block.get("type") == "conceptCard" for block in content_blocks):
        issues.append(_issue("warning", "Lesson section has no conceptCard blocks.", "content"))
    if artifact_only:
        artifact_error = _artifact_only_section_error(section, expected_type="slideshow", expected_page="learn")
        if artifact_error:
            issues.append(_issue("error", artifact_error, "content"))
    replaced_planned_empty_section = bool(planned_section_row and not _items(planned_section_row.get("content")) and content_blocks)

    return _workflow_result(
        stage="section_fill_generation",
        contract_version=SECTION_FILL_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "contentBlockCount": len(content_blocks),
            "sourceIdCount": len(_source_ids_from_value(section)),
            "plannedSourceIdCount": len(source_ids),
            "replacedPlannedEmptySection": replaced_planned_empty_section,
        },
        artifacts={"section": section, "sectionPlan": section_plan, "plannedSection": planned_section_row},
    )
