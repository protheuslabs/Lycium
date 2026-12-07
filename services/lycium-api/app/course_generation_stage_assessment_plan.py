from __future__ import annotations

from typing import Any
from app.course_generation_stage_registry import MODULE_ASSESSMENT_PLAN_CONTRACT, MODULE_PROJECT_ASSESSMENT_CONTRACT, MODULE_QUIZ_ASSESSMENT_CONTRACT
from app.course_generation_stage_support import (
    _items,
    _strings,
    _unique_strings,
    _workflow_result,
    _issue,
    _status_from_issues,
)
from app.course_generation_stage_section_fill import (
    _normalize_concept_text,
)


def _concept_cards_from_sections(sections: list[dict[str, Any]]) -> list[dict[str, Any]]:
    concepts: list[dict[str, Any]] = []
    seen: set[str] = set()
    for section in sections:
        section_id = str(section.get("id") or "")
        for block in _items(section.get("content")):
            if block.get("type") == "conceptCard":
                title = str(block.get("title") or block.get("name") or "").strip()
                if not title:
                    continue
                key = title.lower()
                if key in seen:
                    continue
                seen.add(key)
                concepts.append(
                    {
                        "title": title,
                        "description": str(block.get("description") or f"Use {title} in context."),
                        "sourceSectionId": section_id,
                        "sourceIds": _strings(block.get("sourceIds")) or _strings(section.get("sourceIds")),
                    }
                )
            elif block.get("type") == "conceptCards" and isinstance(block.get("cards"), list):
                for card in _items(block.get("cards")):
                    title = str(card.get("title") or card.get("name") or "").strip()
                    if not title:
                        continue
                    key = title.lower()
                    if key in seen:
                        continue
                    seen.add(key)
                    concepts.append(
                        {
                            "title": title,
                            "description": str(card.get("description") or f"Use {title} in context."),
                            "sourceSectionId": section_id,
                            "sourceIds": _strings(card.get("sourceIds")) or _strings(section.get("sourceIds")),
                        }
                    )
    return concepts


BAD_QUIZ_TEMPLATE_PHRASES = (
    "which answer best demonstrates mastery",
    "source-backed evidence and apply it to a realistic case",
    "memorize the label",
    "before prerequisite ideas have been introduced",
    "assess an unrelated idea",
)


DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO = 0.7


ASSESSMENT_COVERAGE_SCOPE_ALIASES = {
    "current section": "current_section",
    "current sections": "current_section",
    "current module": "current_module",
    "current": "current_module",
    "current and previous section": "current_and_previous_sections",
    "current and previous sections": "current_and_previous_sections",
    "current previous sections": "current_and_previous_sections",
    "current and previous module": "current_and_previous_modules",
    "current and previous modules": "current_and_previous_modules",
    "current previous modules": "current_and_previous_modules",
    "all section": "entire_course",
    "all sections": "entire_course",
    "all module": "entire_course",
    "all modules": "entire_course",
    "entire course": "entire_course",
    "course": "entire_course",
}


def _bounded_ratio(value: Any, default: float) -> float:
    try:
        ratio = float(value)
    except (TypeError, ValueError):
        return default
    return min(1.0, max(0.0, ratio))


def _assessment_min_content_coverage_ratio(module_outline: dict[str, Any]) -> float:
    metadata = module_outline.get("metadata") if isinstance(module_outline.get("metadata"), dict) else {}
    candidates = [
        module_outline.get("minimumContentCoverageRatio"),
        module_outline.get("minContentCoverageRatio"),
        module_outline.get("assessmentCoverageRatio"),
        metadata.get("minimumContentCoverageRatio"),
        metadata.get("minContentCoverageRatio"),
        metadata.get("assessmentCoverageRatio"),
    ]
    for candidate in candidates:
        if candidate is not None:
            return _bounded_ratio(candidate, DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO)
    return DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO


def _normalize_assessment_coverage_scope(value: Any, *, scale: str) -> str:
    normalized = _normalize_concept_text(str(value or ""))
    if normalized in ASSESSMENT_COVERAGE_SCOPE_ALIASES:
        return ASSESSMENT_COVERAGE_SCOPE_ALIASES[normalized]
    if scale == "final":
        return "entire_course"
    if scale == "unit_test":
        return "current_and_previous_modules"
    return "current_module"


def _assessment_coverage_scope(module_outline: dict[str, Any], *, scale: str) -> str:
    metadata = module_outline.get("metadata") if isinstance(module_outline.get("metadata"), dict) else {}
    candidates = [
        module_outline.get("coverageScope"),
        module_outline.get("assessmentCoverageScope"),
        module_outline.get("applyCoverageScope"),
        metadata.get("coverageScope"),
        metadata.get("assessmentCoverageScope"),
        metadata.get("applyCoverageScope"),
    ]
    for candidate in candidates:
        if candidate is not None:
            return _normalize_assessment_coverage_scope(candidate, scale=scale)
    return _normalize_assessment_coverage_scope(None, scale=scale)


def _stable_concept_id(value: str) -> str:
    return _normalize_concept_text(value).replace(" ", "-")


def _section_ids(sections: list[dict[str, Any]]) -> list[str]:
    return _unique_strings([str(section.get("id") or "") for section in sections])


def _concept_ids(concepts: list[dict[str, Any]]) -> list[str]:
    return _unique_strings(
        [_stable_concept_id(_concept_title(concept, "concept")) for concept in concepts]
    )


def _coverage_item_ids_from_sections(sections: list[dict[str, Any]]) -> list[str]:
    values: list[str] = []
    for section in sections:
        values.extend(_strings(section.get("assignedCoverageItemIds")))
        coverage_item_id = str(section.get("coverageItemId") or "").strip()
        if coverage_item_id:
            values.append(coverage_item_id)
        outline = section.get("metadata", {}).get("generationOutline") if isinstance(section.get("metadata"), dict) else {}
        if isinstance(outline, dict):
            values.extend(_strings(outline.get("assignedCoverageItemIds") or outline.get("coverageItemIds")))
            outline_item_id = str(outline.get("coverageItemId") or "").strip()
            if outline_item_id:
                values.append(outline_item_id)
    return _unique_strings(values)


def _module_assessment_override(module_outline: dict[str, Any]) -> str | None:
    metadata = module_outline.get("metadata") if isinstance(module_outline.get("metadata"), dict) else {}
    candidates = [
        module_outline.get("assessmentKind"),
        module_outline.get("assessmentType"),
        module_outline.get("applyKind"),
        module_outline.get("applyType"),
        metadata.get("assessmentKind"),
        metadata.get("assessmentType"),
        metadata.get("applyKind"),
        metadata.get("applyType"),
    ]
    for candidate in candidates:
        normalized = _normalize_concept_text(str(candidate or ""))
        if normalized in {"quiz", "test", "exam", "checkpoint"}:
            return "quiz"
        if normalized in {"project", "lab", "capstone", "portfolio", "performance"}:
            return "project"
    return None


def _module_assessment_text(module_outline: dict[str, Any]) -> str:
    metadata = module_outline.get("metadata") if isinstance(module_outline.get("metadata"), dict) else {}
    rows = [
        module_outline.get("title"),
        module_outline.get("description"),
        module_outline.get("summary"),
        metadata.get("title"),
        metadata.get("description"),
        metadata.get("assessmentNotes"),
    ]
    rows.extend(_strings(module_outline.get("tags")))
    rows.extend(_strings(module_outline.get("learningObjectives") or module_outline.get("learning_objectives")))
    return " ".join(str(row or "") for row in rows).lower()


def _assessment_kind_for_module(module_outline: dict[str, Any]) -> str:
    override = _module_assessment_override(module_outline)
    if override:
        return override
    text = _module_assessment_text(module_outline)
    project_terms = {
        "project",
        "capstone",
        "portfolio",
        "lab",
        "laboratory",
        "design",
        "studio",
        "case study",
        "simulation",
        "field work",
        "practical",
    }
    return "project" if any(term in text for term in project_terms) else "quiz"


def _assessment_scale_for_module(module_title: str, module_number: int, total_module_count: int | None) -> str:
    normalized_title = _normalize_concept_text(module_title)
    if "final" in normalized_title or "capstone" in normalized_title:
        return "final"
    if total_module_count and module_number == total_module_count:
        return "final"
    if module_number > 0 and module_number % 4 == 0:
        return "unit_test"
    return "module_check"


def assessment_coverage_scope_for_module(
    module_outline: dict[str, Any],
    *,
    module_number: int = 1,
    total_module_count: int | None = None,
) -> str:
    module_title = str(module_outline.get("title") or f"Module {module_number}")
    scale = _assessment_scale_for_module(module_title, module_number, total_module_count)
    return _assessment_coverage_scope(module_outline, scale=scale)


def _quiz_question_target(scale: str, taught_concept_count: int) -> int:
    floor = 20 if scale == "final" else 15 if scale == "unit_test" else 10
    return max(floor, taught_concept_count)


def run_module_assessment_plan_workflow(
    module_outline: dict[str, Any],
    filled_lesson_sections: list[dict[str, Any]],
    *,
    module_number: int = 1,
    total_module_count: int | None = None,
    coverage_lesson_sections: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    module_id = str(module_outline.get("id") or f"module-{module_number}")
    module_title = str(module_outline.get("title") or f"Module {module_number}")
    lesson_sections = [
        section
        for section in filled_lesson_sections
        if isinstance(section, dict)
        and str(section.get("pageType") or "learn") == "learn"
        and str(section.get("sectionType") or "lesson").lower() not in {"summary", "assessment"}
    ]
    assessment_kind = _assessment_kind_for_module(module_outline)
    scale = _assessment_scale_for_module(module_title, module_number, total_module_count)
    coverage_sections = [
        section
        for section in (coverage_lesson_sections if isinstance(coverage_lesson_sections, list) else lesson_sections)
        if isinstance(section, dict)
        and str(section.get("pageType") or "learn") == "learn"
        and str(section.get("sectionType") or "lesson").lower() not in {"summary", "assessment"}
    ]
    concepts = _concept_cards_from_sections(lesson_sections)
    target_concepts = _concept_cards_from_sections(coverage_sections) or concepts
    target_concept_ids = _concept_ids(target_concepts)
    target_coverage_item_ids = _coverage_item_ids_from_sections(coverage_sections)
    coverage_scope = assessment_coverage_scope_for_module(
        module_outline,
        module_number=module_number,
        total_module_count=total_module_count,
    )
    minimum_coverage_ratio = _assessment_min_content_coverage_ratio(module_outline)
    question_target = _quiz_question_target(scale, len(target_concepts)) if assessment_kind == "quiz" else 0
    quiz_spec = {
        "questionCount": question_target,
        "timeLimitSeconds": None,
        "multipleAnswerRatio": 0,
        "questionTypes": ["single_answer", "calculation", "classification", "interpretation", "prediction"],
    }
    project_spec = {
        "submissionType": "text",
        "requiredEvidenceCount": 4,
        "rubricCriterionCount": 3,
    }
    issues: list[dict[str, Any]] = []
    if not lesson_sections:
        issues.append(_issue("error", "Assessment planning needs filled lesson sections.", "filledLessonSections"))
    if not concepts:
        issues.append(_issue("error", "Assessment planning needs taught concept cards.", "filledLessonSections[].content"))
    if not target_concepts:
        issues.append(_issue("error", "Assessment planning needs target concepts for coverage.", "coverage.targetConcepts"))
    plan = {
        "contractVersion": "module-assessment-plan-v1",
        "moduleId": module_id,
        "moduleTitle": module_title,
        "assessmentKind": assessment_kind,
        "assessmentScale": scale,
        "coverageScope": coverage_scope,
        "minimumContentCoverageRatio": minimum_coverage_ratio,
        "targetSectionIds": _section_ids(coverage_sections),
        "targetConceptIds": target_concept_ids,
        "targetCoverageItemIds": target_coverage_item_ids,
        "targetConcepts": target_concepts,
        "coverageUniverse": {
            "sectionCount": len(coverage_sections),
            "conceptCount": len(target_concept_ids),
            "coverageItemCount": len(target_coverage_item_ids),
        },
        "questionTarget": question_target,
        "projectTarget": assessment_kind == "project",
        "quizSpec": quiz_spec if assessment_kind == "quiz" else None,
        "projectSpec": project_spec if assessment_kind == "project" else None,
        "taughtConcepts": concepts,
        "routingReason": (
            "Explicit or project-like module signals require applied work."
            if assessment_kind == "project"
            else "Default module Apply section should check taught concepts with realistic quiz items."
        ),
        "nextWorkflow": MODULE_PROJECT_ASSESSMENT_CONTRACT if assessment_kind == "project" else MODULE_QUIZ_ASSESSMENT_CONTRACT,
    }
    return _workflow_result(
        stage="module_assessment_planning",
        contract_version=MODULE_ASSESSMENT_PLAN_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "lessonSectionCount": len(lesson_sections),
            "taughtConceptCount": len(concepts),
            "targetSectionCount": len(coverage_sections),
            "targetConceptCount": len(target_concept_ids),
            "minimumContentCoverageRatio": minimum_coverage_ratio,
            "assessmentKind": assessment_kind,
            "assessmentScale": scale,
            "coverageScope": coverage_scope,
            "questionTarget": question_target,
        },
        artifacts={"assessmentPlan": plan, "filledLessonSections": lesson_sections, "taughtConcepts": concepts},
    )


def _concept_title(concept: dict[str, Any], fallback: str) -> str:
    return str(concept.get("title") or concept.get("name") or fallback).strip() or fallback
