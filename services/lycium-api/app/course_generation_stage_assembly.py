from __future__ import annotations

from typing import Any
from app.course_agent_assembly import _coerce_generated_section, _source_ids_from_outline
from app.course_agent_staged_support import _infer_pacing_label, _normalize_summary_for_pacing, _with_generation_outline_metadata
from app.course_generation_stage_registry import MODULE_ASSEMBLY_CONTRACT, MODULE_SUMMARY_SECTION_CONTRACT
from app.course_generation_stage_support import (
    _items,
    _strings,
    _workflow_result,
    _issue,
    _status_from_issues,
)
from app.course_generation_stage_section_fill import (
    _source_ids_from_value,
    _normalize_explicit_source_refs,
)
from app.course_generation_stage_artifact_validation import (
    _artifact_only_section_error,
)
from app.course_generation_stage_assessment_plan import (
    _concept_cards_from_sections,
)


def _summary_section_from_sections(
    *,
    module_id: str,
    module_title: str,
    module_number: int,
    pacing_label: str,
    source_ids: list[str],
    sections: list[dict[str, Any]],
) -> dict[str, Any]:
    concepts: list[dict[str, Any]] = []
    for section in sections:
        for block in _items(section.get("content")):
            if block.get("type") != "conceptCard":
                continue
            title = str(block.get("title") or block.get("name") or "").strip()
            if not title:
                continue
            concepts.append(
                {
                    "type": "conceptCard",
                    "title": title,
                    "description": str(block.get("description") or f"Review {title}."),
                    "sourceSectionId": section.get("id"),
                    "sourceIds": _strings(block.get("sourceIds")) or _strings(section.get("sourceIds")),
                }
            )
    summary = {
        "id": f"{module_id}-summary",
        "title": f"{pacing_label} {module_number} Concept Review",
        "pageType": "learn",
        "sectionType": "summary",
        "content": [{"type": "heading", "title": f"{pacing_label} concepts"}, *concepts[:16]],
    }
    summary_source_ids = _source_ids_from_value(summary)
    if summary_source_ids:
        summary["sourceIds"] = summary_source_ids
    return _normalize_summary_for_pacing(summary, pacing_label)


def run_module_summary_section_workflow(
    module_outline: dict[str, Any],
    filled_lesson_sections: list[dict[str, Any]],
    *,
    module_number: int = 1,
    fallback_source_ids: list[str] | None = None,
    pacing_label: str | None = None,
    generated_section: dict[str, Any] | None = None,
) -> dict[str, Any]:
    module_id = str(module_outline.get("id") or f"module-{module_number}")
    module_title = str(module_outline.get("title") or f"Module {module_number}")
    module_source_ids = _source_ids_from_outline(module_outline, fallback_source_ids or _strings(module_outline.get("sourceIds")))
    label = pacing_label or _infer_pacing_label({"modules": [module_outline]})
    lesson_sections = [
        section
        for section in filled_lesson_sections
        if isinstance(section, dict)
        and str(section.get("pageType") or "learn") == "learn"
        and str(section.get("sectionType") or "lesson").lower() not in {"summary", "assessment"}
    ]
    artifact_only = module_outline.get("contentComposition") == "independent-artifacts-v1"
    raw_section = (
        generated_section
        if isinstance(generated_section, dict)
        else _summary_section_from_sections(
            module_id=module_id,
            module_title=module_title,
            module_number=module_number,
            pacing_label=label,
            source_ids=module_source_ids,
            sections=lesson_sections,
        )
    )
    section = _coerce_generated_section(
        raw_section,
        fallback_id=f"{module_id}-summary",
        fallback_title=f"{label} {module_number} Concept Review",
        page_type="learn",
        section_type="summary",
        source_ids=module_source_ids,
    )
    if isinstance(generated_section, dict):
        section = _normalize_explicit_source_refs(section, raw_section, module_source_ids)
    else:
        summary_source_ids = _source_ids_from_value(section)
        if summary_source_ids:
            section["sourceIds"] = summary_source_ids
        else:
            section.pop("sourceIds", None)
    section = _with_generation_outline_metadata(
        section,
        module_outline=module_outline,
        section_outline={
            "id": section.get("id"),
            "title": section.get("title"),
            "description": f"Summarize concepts introduced in {module_title}.",
            "conceptKeywords": [concept["title"] for concept in _concept_cards_from_sections(lesson_sections)],
            "learningObjectives": [f"Review the raw concepts introduced in {module_title}."],
            "planningSource": "module_summary_section_workflow",
        },
        source_ids=_strings(section.get("sourceIds")),
        role="summary",
    )
    section = _normalize_summary_for_pacing(section, label)

    content_blocks = _items(section.get("content"))
    if artifact_only:
        error = _artifact_only_section_error(section, expected_type="slideshow", expected_page="learn")
        issues = [] if error is None and lesson_sections else [_issue("error", error or "An optional summary artifact requires completed instructional sections first.", "content")]
        return _workflow_result(
            stage="module_summary_section_generation",
            contract_version=MODULE_SUMMARY_SECTION_CONTRACT,
            status=_status_from_issues(issues),
            issues=issues,
            metrics={"lessonSectionCount": len(lesson_sections), "contentBlockCount": len(content_blocks), "summaryArtifact": True},
            artifacts={"section": section, "filledLessonSections": lesson_sections},
        )
    concept_blocks = [block for block in content_blocks if block.get("type") == "conceptCard"]
    quiz_blocks = [block for block in content_blocks if block.get("type") == "quiz"]
    issues: list[dict[str, Any]] = []
    if not lesson_sections:
        issues.append(_issue("error", "Summary generation needs filled lesson sections before a module concept inventory can be created.", "filledLessonSections"))
    if str(section.get("pageType") or "") != "learn":
        issues.append(_issue("error", "Summary generation must create a Learn page.", "pageType"))
    if str(section.get("sectionType") or "") != "summary":
        issues.append(_issue("error", "Summary generation must create a summary section.", "sectionType"))
    if not content_blocks:
        issues.append(_issue("error", "Summary generation produced no content blocks.", "content"))
    if quiz_blocks:
        issues.append(_issue("error", "Summary sections must not contain quiz blocks.", "content"))
    if not concept_blocks:
        issues.append(_issue("error", "Summary sections need conceptCard blocks copied from filled lessons.", "content"))

    return _workflow_result(
        stage="module_summary_section_generation",
        contract_version=MODULE_SUMMARY_SECTION_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "lessonSectionCount": len(lesson_sections),
            "conceptCardCount": len(concept_blocks),
            "contentBlockCount": len(content_blocks),
            "sourceIdCount": len(_source_ids_from_value(section)),
            "generatedFromFilledLessons": not isinstance(generated_section, dict),
        },
        artifacts={"section": section, "filledLessonSections": lesson_sections},
    )


def run_module_assembly_workflow(
    module_outline: dict[str, Any],
    filled_sections: list[dict[str, Any]],
    *,
    module_number: int = 1,
    fallback_source_ids: list[str] | None = None,
    pacing_label: str | None = None,
) -> dict[str, Any]:
    module_id = str(module_outline.get("id") or f"module-{module_number}")
    module_title = str(module_outline.get("title") or f"Module {module_number}")
    source_ids = _source_ids_from_outline(module_outline, fallback_source_ids or _strings(module_outline.get("sourceIds")))
    sections = [section for section in filled_sections if isinstance(section, dict)]
    module = {"id": module_id, "title": module_title, "sourceIds": source_ids, "sections": sections}
    issues: list[dict[str, Any]] = []
    if not sections:
        issues.append(_issue("error", "Module assembly produced no sections.", "sections"))
    if module_outline.get("contentComposition") != "independent-artifacts-v1" and not any(str(section.get("sectionType") or "") == "summary" for section in sections):
        issues.append(_issue("error", "Module assembly must end with a summary section.", "sections"))
    if not any(str(section.get("pageType") or "") == "apply" for section in sections):
        issues.append(_issue("warning", "Module assembly has no apply/practice section yet.", "sections"))

    return _workflow_result(
        stage="module_assembly",
        contract_version=MODULE_ASSEMBLY_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "sectionCount": len(sections),
            "lessonSectionCount": sum(1 for section in sections if str(section.get("sectionType") or "") == "lesson"),
            "applySectionCount": sum(1 for section in sections if str(section.get("pageType") or "") == "apply"),
            "summarySectionCount": sum(1 for section in sections if str(section.get("sectionType") or "") == "summary"),
            "contentReadySectionCount": sum(1 for section in sections if _items(section.get("content"))),
            "sourceIdCount": len(source_ids),
        },
        artifacts={"module": module},
    )


__all__ = [
    "CLUSTER_GENERATION_CONTRACT",
    "CLUSTER_PLAN_CONTRACT",
    "CLUSTER_QUALITY_REPORT_CONTRACT",
    "COURSE_MODULE_OUTLINE_CONTRACT",
    "COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT",
    "COURSE_TEMPLATE_ARTIFACT_CONTRACT",
    "COURSE_TEMPLATE_CONTRACT",
    "COURSE_TEMPLATE_QUALITY_REPORT_CONTRACT",
    "COURSE_WRAPPER_GENERATION_CONTRACT",
    "COURSE_WRAPPER_QUALITY_REPORT_CONTRACT",
    "MODULE_ASSESSMENT_PLAN_CONTRACT",
    "MODULE_APPLY_SECTION_CONTRACT",
    "MODULE_ASSEMBLY_CONTRACT",
    "MODULE_PROJECT_ASSESSMENT_CONTRACT",
    "MODULE_QUIZ_ASSESSMENT_CONTRACT",
    "MODULE_SECTION_PLAN_CONTRACT",
    "MODULE_SUMMARY_SECTION_CONTRACT",
    "PROGRAM_BRIEF_CONTRACT",
    "PROGRAM_GENERATION_CONTRACT",
    "REQUIREMENT_GROUP_PLAN_CONTRACT",
    "SECTION_FILL_CONTRACT",
    "SOURCE_PACKET_OUTLINE_CONTRACT_VERSION",
    "STAGE_WORKFLOW_VERSION",
    "assessment_coverage_scope_for_module",
    "compact_module_apply_workflow_reports",
    "compact_stage_workflow_report",
    "run_cluster_generation_workflow",
    "run_course_module_outline_workflow",
    "run_course_template_workflow",
    "run_course_wrapper_generation_workflow",
    "run_module_assessment_plan_workflow",
    "run_module_apply_section_workflow",
    "run_module_assembly_workflow",
    "run_module_project_assessment_workflow",
    "run_module_quiz_assessment_workflow",
    "run_module_section_plan_workflow",
    "run_module_summary_section_workflow",
    "run_program_brief_workflow",
    "run_program_generation_workflow",
    "run_requirement_group_plan_workflow",
    "run_section_fill_workflow",
]
