
from __future__ import annotations

import json
import re
from typing import Any, Callable

from app.course_agent_contract import normalize_course
from app.course_agent_providers import call_agent_model
from app.course_agent_response import extract_message_content, json_from_model_text
from app.course_agent_types import CourseAgentError
from app.course_source_packet_mapping import source_records_from_inputs

from app.course_agent_assembly_input_source_records import (
    CourseGenerationCheckpoint,
    _input_source_records,
    _merge_input_sources,
    _model_json,
    _base_agent_trace,
    _partial_course_from_stages,
    _emit_checkpoint,
    _module_lesson_titles,
    _strings,
    _unique_strings,
    _outline_concepts,
    _target_section_count,
    _human_title,
    _lesson_title_concepts,
    _source_ids_from_outline,
)




def _module_lesson_outlines(module_outline: dict) -> list[dict[str, Any]]:
    if module_outline.get("planningSource") == "model_curriculum" and isinstance(module_outline.get("sectionPlanHints"), list):
        return module_outline["sectionPlanHints"]
    raw_sections = module_outline.get("sections")
    lesson_outlines: list[dict[str, Any]] = []
    if isinstance(raw_sections, list):
        for section in raw_sections:
            if not isinstance(section, dict):
                continue
            title = str(section.get("title") or "").strip()
            lowered = title.lower()
            section_type = str(section.get("sectionType") or section.get("section_type") or "").lower()
            page_type = str(section.get("pageType") or section.get("page_type") or "").lower()
            if not title or section_type in {"assessment", "summary"} or page_type == "apply":
                continue
            if any(marker in lowered for marker in ("quiz", "assessment", "summary", "review")):
                continue
            lesson_outlines.append(section)
    if lesson_outlines:
        return lesson_outlines[:6]
    raw_hints = module_outline.get("sectionPlanHints") or module_outline.get("sectionPlans")
    if isinstance(raw_hints, list):
        for section in raw_hints:
            if not isinstance(section, dict):
                continue
            title = str(section.get("title") or "").strip()
            lowered = title.lower()
            section_type = str(section.get("sectionType") or section.get("section_type") or "").lower()
            page_type = str(section.get("pageType") or section.get("page_type") or "").lower()
            if not title or section_type in {"assessment", "summary"} or page_type == "apply":
                continue
            if any(marker in lowered for marker in ("quiz", "assessment", "summary", "review")):
                continue
            lesson_outlines.append(section)
    if lesson_outlines:
        return lesson_outlines[:6]
    module_title = str(module_outline.get("title") or "Module").strip()
    module_source_ids = _source_ids_from_outline(module_outline, _strings(module_outline.get("sourceIds")))
    outline_concepts = _outline_concepts(module_outline)
    concepts = outline_concepts or [module_title]
    coverage_item_ids = _strings(module_outline.get("assignedCoverageItemIds") or module_outline.get("coverageItemIds"))
    coverage_must_teach = _strings(module_outline.get("coverageMustTeach") or module_outline.get("mustTeach"))
    lesson_titles = _module_lesson_titles(module_outline)
    generated_outlines: list[dict[str, Any]] = []
    for index in range(1, _target_section_count(module_outline) + 1):
        focus = "Foundations" if index == 1 else "Applied Practice" if index == 2 else f"Extension {index}"
        fallback_primary_concept = concepts[(index - 1) % len(concepts)]
        title = lesson_titles[index - 1] if index - 1 < len(lesson_titles) else f"{_human_title(fallback_primary_concept)} {focus}"
        title_concepts = _lesson_title_concepts(title)
        primary_concept = (
            title_concepts[0]
            if title_concepts and not outline_concepts
            else fallback_primary_concept
        )
        nearby_concepts = (
            title_concepts
            if title_concepts and not outline_concepts
            else _unique_strings(
                [
                    primary_concept,
                    *concepts[index : index + 2],
                ],
                limit=3,
            )
        )
        generated_outlines.append(
            {
                "id": str(module_outline.get("id") or "module") + f"-section-{index}",
                "title": title,
                "description": (
                    f"Planning reference for content generation: cover {primary_concept} within {module_title}, "
                    f"using {', '.join(nearby_concepts)} as the section scope."
                ),
                "learning_objectives": [
                    f"Explain {primary_concept} in the context of {module_title}.",
                    f"Use source-backed evidence to apply {primary_concept} to a learner-facing example.",
                ],
                "concept_keywords": nearby_concepts,
                "sourceIds": module_source_ids,
                "planningSource": str(module_outline.get("planningSource") or "module_outline"),
                "assignedCoverageItemIds": coverage_item_ids,
                "coverageItemId": coverage_item_ids[(index - 1) % len(coverage_item_ids)] if coverage_item_ids else "",
                "coverageMustTeach": coverage_must_teach or nearby_concepts,
            }
        )
    return generated_outlines


def _valid_source_ids(raw_source_ids: Any, fallback_source_ids: list[str]) -> list[str]:
    allowed = {str(source_id) for source_id in fallback_source_ids}
    provided = [
        str(source_id)
        for source_id in raw_source_ids
        if str(source_id).strip() and (not allowed or str(source_id) in allowed)
    ] if isinstance(raw_source_ids, list) else []
    return provided or list(fallback_source_ids)


def _importance_rank(value: str) -> int:
    return {
        "required": 0,
        "recommended": 1,
        "remedial": 2,
        "optional": 3,
        "alternate": 4,
        "enrichment": 5,
    }.get(value, 6)


def _requirement_title(requirement: dict[str, Any]) -> str:
    title = str(requirement.get("title") or requirement.get("requirementId") or requirement.get("id") or "").strip()
    return title or "Curriculum requirement"


def _requirement_score(requirement: dict[str, Any]) -> float:
    score = requirement.get("score")
    if isinstance(score, int | float):
        return float(score)
    frequency = requirement.get("frequency")
    if isinstance(frequency, int | float):
        return float(frequency)
    return 0.0


def _requirements_from_benchmark_context(benchmark_context: dict | None) -> list[dict[str, Any]]:
    if not isinstance(benchmark_context, dict):
        return []
    raw_origins = benchmark_context.get("requirementOrigins")
    origins = [origin for origin in raw_origins if isinstance(origin, dict)] if isinstance(raw_origins, list) else []
    if origins:
        return sorted(
            origins,
            key=lambda origin: (
                _importance_rank(str(origin.get("importance") or "")),
                -_requirement_score(origin),
                _requirement_title(origin),
            ),
        )

    raw_benchmarks = benchmark_context.get("curriculumBenchmarks")
    benchmarks = [benchmark for benchmark in raw_benchmarks if isinstance(benchmark, dict)] if isinstance(raw_benchmarks, list) else []
    requirements: list[dict[str, Any]] = []
    for benchmark in benchmarks:
        benchmark_id = str(benchmark.get("id") or "")
        if benchmark_id == "benchmark-generated-intake":
            continue
        raw_requirements = benchmark.get("extractedRequirements")
        if not isinstance(raw_requirements, list):
            continue
        for requirement in raw_requirements:
            if not isinstance(requirement, dict):
                continue
            requirements.append(
                {
                    "requirementId": str(requirement.get("id") or ""),
                    "title": str(requirement.get("title") or ""),
                    "importance": str(requirement.get("importance") or "recommended"),
                    "evidenceRefs": requirement.get("origin", {}).get("evidenceRefs", [])
                    if isinstance(requirement.get("origin"), dict)
                    else [],
                    "benchmarkIds": [benchmark_id] if benchmark_id else [],
                    "score": _requirement_score(requirement),
                }
            )
    return sorted(
        requirements,
        key=lambda requirement: (
            _importance_rank(str(requirement.get("importance") or "")),
            -_requirement_score(requirement),
            _requirement_title(requirement),
        ),
    )


def _chunk_requirements(requirements: list[dict[str, Any]], module_count: int) -> list[list[dict[str, Any]]]:
    if not requirements:
        return []
    module_count = max(1, min(module_count, len(requirements)))
    chunks: list[list[dict[str, Any]]] = [[] for _ in range(module_count)]
    for index, requirement in enumerate(requirements):
        chunks[index % module_count].append(requirement)
    return [chunk for chunk in chunks if chunk]


def _module_outlines_from_requirements(requirements: list[dict[str, Any]], desired_module_count: int) -> list[dict[str, Any]]:
    modules: list[dict[str, Any]] = []
    for index, group in enumerate(_chunk_requirements(requirements, desired_module_count), start=1):
        titles = [_requirement_title(requirement) for requirement in group]
        evidence_refs = list(
            dict.fromkeys(
                str(ref)
                for requirement in group
                for ref in requirement.get("evidenceRefs", [])
                if str(ref).strip()
            )
        )
        requirement_ids = [
            str(requirement.get("requirementId") or requirement.get("id") or f"requirement-{index}-{item_index}")
            for item_index, requirement in enumerate(group, start=1)
        ]
        modules.append(
            {
                "id": f"module-{index}",
                "title": f"Module {index}: {titles[0]}",
                "objective": "Teach and assess benchmark-derived requirements: " + "; ".join(titles),
                "lessonTitles": titles[:6],
                "requirementOriginIds": requirement_ids,
                "requirementOrigins": group,
                "evidenceRefs": evidence_refs,
                "planningSource": "benchmark_requirements",
                "sourceIds": evidence_refs,
            }
        )
    return modules


def _coerce_generated_section(
    raw_section: dict,
    *,
    fallback_id: str,
    fallback_title: str,
    page_type: str,
    section_type: str,
    source_ids: list[str],
) -> dict:
    section = raw_section
    if isinstance(raw_section.get("section"), dict):
        section = raw_section["section"]
    elif isinstance(raw_section.get("sections"), list) and raw_section["sections"] and isinstance(raw_section["sections"][0], dict):
        section = raw_section["sections"][0]

    content = section.get("content") if isinstance(section.get("content"), list) else []
    return {
        **section,
        "id": str(section.get("id") or fallback_id),
        "title": str(section.get("title") or fallback_title),
        "pageType": str(section.get("pageType") or page_type),
        "sectionType": str(section.get("sectionType") or section_type),
        "sourceIds": _valid_source_ids(section.get("sourceIds"), source_ids),
        "content": content,
    }


def _coerce_media_block(raw_media: dict, source_ids: list[str]) -> tuple[dict[str, Any] | None, str | None]:
    if raw_media.get("available") is False:
        return None, str(raw_media.get("reason") or "No source-backed video was available.")

    block = raw_media.get("block") if isinstance(raw_media.get("block"), dict) else raw_media
    block_type = str(block.get("type") or "").strip().lower()
    url = str(block.get("url") or block.get("embedUrl") or "").strip()
    if block_type not in {"video", "embed"}:
        return None, "Media stage did not return a video or embed block."
    if not url.startswith("http://") and not url.startswith("https://"):
        return None, "Media stage did not return a usable source-backed URL."

    coerced = {
        **block,
        "type": "video",
        "url": url,
        "sourceIds": _valid_source_ids(block.get("sourceIds"), source_ids),
    }
    if block.get("title"):
        coerced["title"] = str(block.get("title"))
    return coerced, None


def _insert_media_block(sections: list[dict], media_block: dict[str, Any]) -> bool:
    if not sections:
        return False
    content = sections[0].get("content")
    if not isinstance(content, list):
        return False
    insert_at = len(content)
    for index, block in enumerate(content):
        if isinstance(block, dict) and block.get("type") in {"heading", "conceptCard", "concept_card", "conceptCards", "concept_cards"}:
            insert_at = index
            break
    content.insert(insert_at, media_block)
    sections[0]["content"] = content
    return True


def _coerce_plan_modules(plan: dict, desired_module_count: int, *, benchmark_context: dict | None = None) -> list[dict]:
    requirement_modules = _module_outlines_from_requirements(
        _requirements_from_benchmark_context(benchmark_context),
        desired_module_count,
    )
    if requirement_modules:
        return requirement_modules

    modules = plan.get("modules")
    if not isinstance(modules, list):
        modules = []
    coerced = [module for module in modules if isinstance(module, dict)]
    if coerced:
        return coerced[:desired_module_count]
    return [
        {
            "id": f"module-{index}",
            "title": f"Module {index}",
            "objective": "Teach one coherent part of the requested course.",
            "lessonTitles": ["Core idea", "Applied workflow"],
            "sourceIds": [],
        }
        for index in range(1, desired_module_count + 1)
    ]
