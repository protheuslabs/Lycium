from __future__ import annotations

from typing import Any
from app.course_agent_assembly import _coerce_generated_section
from app.course_agent_staged_support import _with_generation_outline_metadata
from app.course_generation_stage_registry import MODULE_APPLY_SECTION_CONTRACT
from app.course_generation_stage_support import (
    _items,
    _strings,
    _unique_strings,
    _workflow_result,
    _issue,
    _status_from_issues,
)
from app.course_generation_stage_section_fill import (
    _source_ids_from_value,
    _strip_source_id_refs,
)
from app.course_generation_stage_artifact_validation import (
    _artifact_only_section_error,
)
from app.course_generation_stage_assessment_plan import (
    _concept_cards_from_sections,
    DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO,
    _bounded_ratio,
    run_module_assessment_plan_workflow,
)
from app.course_generation_stage_assessment import (
    _quiz_bad_template_phrase_count,
    _target_concept_ids_from_assessment_plan,
    _concept_ids_from_quiz_questions,
    _concept_ids_from_project_blocks,
    _coverage_ratio,
    _section_assessment_plan_metadata,
    run_module_quiz_assessment_workflow,
    run_module_project_assessment_workflow,
    _quiz_questions,
    _valid_quiz_question_count,
)


def run_module_apply_section_workflow(
    module_outline: dict[str, Any],
    filled_lesson_sections: list[dict[str, Any]],
    *,
    module_number: int = 1,
    total_module_count: int | None = None,
    coverage_lesson_sections: list[dict[str, Any]] | None = None,
    fallback_source_ids: list[str] | None = None,
    generated_section: dict[str, Any] | None = None,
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
    if module_outline.get("contentComposition") == "independent-artifacts-v1":
        section = _coerce_generated_section(
            generated_section if isinstance(generated_section, dict) else {},
            fallback_id=f"{module_id}-apply",
            fallback_title=f"Apply: {module_title}",
            page_type="apply",
            section_type="assessment",
            source_ids=[],
        )
        section = _strip_source_id_refs(section)
        section = _with_generation_outline_metadata(
            section,
            module_outline=module_outline,
            section_outline={"id": section.get("id"), "title": section.get("title"), "learningObjectives": _strings(module_outline.get("learningObjectives")), "planningSource": "module_apply_section_workflow"},
            source_ids=[],
            role="assessment",
        )
        section = _strip_source_id_refs(section)
        error = _artifact_only_section_error(section, expected_type="assessmentActivity", expected_page="apply")
        issues = [] if error is None and lesson_sections else [_issue("error", error or "Assessment generation requires completed instructional sections first.", "content")]
        return _workflow_result(
            stage="module_apply_section_generation",
            contract_version=MODULE_APPLY_SECTION_CONTRACT,
            status=_status_from_issues(issues),
            issues=issues,
            metrics={"lessonSectionCount": len(lesson_sections), "contentBlockCount": len(_items(section.get("content"))), "assessmentKind": "standalone-artifact"},
            artifacts={"section": section, "filledLessonSections": lesson_sections},
        )
    concepts = _concept_cards_from_sections(lesson_sections)
    assessment_plan_report = run_module_assessment_plan_workflow(
        module_outline,
        lesson_sections,
        module_number=module_number,
        total_module_count=total_module_count,
        coverage_lesson_sections=coverage_lesson_sections,
    )
    assessment_plan = (
        assessment_plan_report.get("artifacts", {}).get("assessmentPlan")
        if isinstance(assessment_plan_report.get("artifacts"), dict)
        else None
    )
    assessment_plan = assessment_plan if isinstance(assessment_plan, dict) else {}
    assessment_subworkflow_report: dict[str, Any] | None = None
    raw_section = (
        generated_section
        if isinstance(generated_section, dict)
        else None
    )
    if raw_section is None:
        if assessment_plan.get("assessmentKind") == "project":
            assessment_subworkflow_report = run_module_project_assessment_workflow(module_outline, assessment_plan)
        else:
            assessment_subworkflow_report = run_module_quiz_assessment_workflow(module_outline, assessment_plan)
        raw_section = (
            assessment_subworkflow_report.get("artifacts", {}).get("section")
            if isinstance(assessment_subworkflow_report.get("artifacts"), dict)
            else None
        )
    if not isinstance(raw_section, dict):
        raw_section = {
            "id": f"{module_id}-apply",
            "title": f"Apply: {module_title}",
            "pageType": "apply",
            "sectionType": "assessment",
            "content": [],
        }
    section = _coerce_generated_section(
        raw_section,
        fallback_id=f"{module_id}-apply",
        fallback_title=f"Apply: {module_title}",
        page_type="apply",
        section_type="assessment",
        source_ids=[],
    )
    section = _strip_source_id_refs(section)
    content_blocks = _items(section.get("content"))
    quiz_blocks = [block for block in content_blocks if block.get("type") == "quiz"]
    project_blocks = [block for block in content_blocks if block.get("type") == "project"]
    if quiz_blocks and str(section.get("sectionType") or "").lower() in {"", "quiz", "practice"}:
        section = {**section, "sectionType": "assessment"}
    section = _with_generation_outline_metadata(
        section,
        module_outline=module_outline,
        section_outline={
            "id": section.get("id"),
            "title": section.get("title"),
            "description": f"Assess concepts taught in {module_title}.",
            "conceptKeywords": [concept["title"] for concept in concepts],
            "learningObjectives": [f"Demonstrate mastery of concepts taught in {module_title}."],
            "planningSource": "module_apply_section_workflow",
        },
        source_ids=[],
        role="assessment",
    )
    section = _strip_source_id_refs(section)

    question_count = sum(len(_quiz_questions(block)) for block in quiz_blocks)
    valid_question_count = sum(_valid_quiz_question_count(_quiz_questions(block)) for block in quiz_blocks)
    taught_concepts = [str(concept.get("title") or "") for concept in concepts if str(concept.get("title") or "").strip()]
    quiz_questions = [question for block in quiz_blocks for question in _quiz_questions(block)]
    bad_template_phrase_count = _quiz_bad_template_phrase_count(quiz_questions)
    target_concept_ids = _target_concept_ids_from_assessment_plan(assessment_plan)
    quiz_assessed_concept_ids = _concept_ids_from_quiz_questions(quiz_questions)
    project_assessed_concept_ids = _concept_ids_from_project_blocks(project_blocks)
    assessed_concept_ids = _unique_strings([*quiz_assessed_concept_ids, *project_assessed_concept_ids])
    content_coverage_ratio = _coverage_ratio(assessed_concept_ids, target_concept_ids)
    minimum_coverage_ratio = _bounded_ratio(
        assessment_plan.get("minimumContentCoverageRatio"),
        DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO,
    )

    issues: list[dict[str, Any]] = []
    if not lesson_sections:
        issues.append(_issue("error", "Apply generation needs filled lesson sections before assessment can be created.", "filledLessonSections"))
    if not concepts:
        issues.append(_issue("error", "Apply generation needs taught concept cards from filled lesson sections.", "filledLessonSections[].content"))
    if assessment_plan_report.get("status") == "failed":
        issues.append(_issue("error", "Apply generation assessment planning failed.", "assessmentPlan"))
    if assessment_subworkflow_report is not None and assessment_subworkflow_report.get("status") == "failed":
        issues.append(_issue("error", "Apply generation routed sub-workflow failed.", "assessmentSubWorkflow"))
    if str(section.get("pageType") or "") != "apply":
        issues.append(_issue("error", "Apply generation must create an Apply page.", "pageType"))
    if str(section.get("sectionType") or "") not in {"assessment", "project"}:
        issues.append(_issue("error", "Apply generation must create an assessment or project section.", "sectionType"))
    if not content_blocks:
        issues.append(_issue("error", "Apply generation produced no content blocks.", "content"))
    if not quiz_blocks and not project_blocks:
        issues.append(_issue("error", "Apply generation must create a quiz or project block.", "content"))
    if quiz_blocks and len(quiz_blocks) != len(content_blocks):
        issues.append(_issue("error", "Quiz Apply sections must contain quiz blocks only.", "content"))
    if quiz_blocks and question_count < 10:
        issues.append(_issue("error", "Quiz Apply sections need at least 10 questions.", "content[].questions"))
    if quiz_blocks and valid_question_count != question_count:
        issues.append(_issue("error", "Every quiz question needs question, options, and zero-based answer indexes.", "content[].questions"))
    if quiz_blocks and bad_template_phrase_count:
        issues.append(_issue("error", "Quiz Apply sections must ask realistic assessment questions, not generic mastery-template questions.", "content[].questions"))
    if (quiz_blocks or project_blocks) and content_coverage_ratio < minimum_coverage_ratio:
        issues.append(_issue("error", "Apply generation does not cover enough target content.", "assessmentPlan.minimumContentCoverageRatio"))

    section_metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
    section = {
        **section,
        "metadata": {
            **section_metadata,
            "assessmentPlan": _section_assessment_plan_metadata(
                assessment_plan,
                assessed_concept_ids=assessed_concept_ids,
                content_coverage_ratio=content_coverage_ratio,
                assessment_subworkflow_report=assessment_subworkflow_report,
            ),
        },
    }
    section = _strip_source_id_refs(section)

    return _workflow_result(
        stage="module_apply_section_generation",
        contract_version=MODULE_APPLY_SECTION_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "lessonSectionCount": len(lesson_sections),
            "taughtConceptCount": len(taught_concepts),
            "targetConceptCount": len(target_concept_ids),
            "assessedConceptCount": len(set(assessed_concept_ids) & set(target_concept_ids)),
            "contentCoverageRatio": content_coverage_ratio,
            "minimumContentCoverageRatio": minimum_coverage_ratio,
            "coverageScope": assessment_plan.get("coverageScope"),
            "contentBlockCount": len(content_blocks),
            "quizBlockCount": len(quiz_blocks),
            "projectBlockCount": len(project_blocks),
            "questionCount": question_count,
            "validQuestionCount": valid_question_count,
            "badTemplatePhraseCount": bad_template_phrase_count,
            "sourceIdCount": len(_source_ids_from_value(section)),
            "generatedFromFilledLessons": not isinstance(generated_section, dict),
            "assessmentKind": assessment_plan.get("assessmentKind"),
            "assessmentScale": assessment_plan.get("assessmentScale"),
            "assessmentPlanStatus": assessment_plan_report.get("status"),
            "assessmentSubWorkflowStatus": assessment_subworkflow_report.get("status") if assessment_subworkflow_report else None,
        },
        artifacts={
            "section": section,
            "filledLessonSections": lesson_sections,
            "taughtConcepts": concepts,
            "assessmentPlan": assessment_plan,
            "assessmentPlanReport": assessment_plan_report,
            "assessmentSubWorkflowReport": assessment_subworkflow_report,
        },
    )
