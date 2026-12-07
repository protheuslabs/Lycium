from __future__ import annotations

from typing import Any
from app.course_generation_stage_registry import MODULE_PROJECT_ASSESSMENT_CONTRACT, MODULE_QUIZ_ASSESSMENT_CONTRACT
from app.course_generation_stage_support import (
    _items,
    _strings,
    _unique_strings,
    _workflow_result,
    _issue,
    _status_from_issues,
)
from app.course_generation_stage_section_fill import (
    _concept_display_name,
    _concept_definition,
)
from app.course_generation_stage_assessment_plan import (
    BAD_QUIZ_TEMPLATE_PHRASES,
    DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO,
    _bounded_ratio,
    _stable_concept_id,
    _concept_ids,
    _concept_title,
)


def _make_quiz_question(
    *,
    index: int,
    question: str,
    options: list[str],
    concept_title: str,
    source_section_id: str | None = None,
) -> dict[str, Any]:
    return {
        "id": f"q{index + 1}",
        "question": question,
        "options": options,
        "answers": [0],
        "conceptIds": [concept_title],
        "sourceSectionId": source_section_id,
    }


def _quiz_question_for_concept(concept: dict[str, Any], *, index: int, module_title: str) -> dict[str, Any]:
    concept_title = _concept_title(concept, module_title)
    display_title = _concept_display_name(concept_title)
    source_section_id = str(concept.get("sourceSectionId") or "") or None
    definition = str(concept.get("description") or _concept_definition(concept_title))
    variant = index % 4
    if variant == 0:
        return _make_quiz_question(
            index=index,
            concept_title=display_title,
            source_section_id=source_section_id,
            question=f"A learner is analyzing a realistic case in {module_title}. What is the best first use of {display_title}?",
            options=[
                f"Define the relevant variables, connect them to evidence, and apply {display_title} to the case.",
                f"Use {display_title} as a label before checking what the case actually says.",
                "Choose a conclusion first and then look for details that agree with it.",
                "Skip assumptions because the topic name already gives the answer.",
            ],
        )
    if variant == 1:
        return _make_quiz_question(
            index=index,
            concept_title=display_title,
            source_section_id=source_section_id,
            question=f"Which response would make work with {display_title} most reliable?",
            options=[
                "State assumptions, use the section definition, and test the idea against an example.",
                "Treat the term as self-explanatory and avoid checking edge cases.",
                "Focus only on wording and ignore the situation being analyzed.",
                "Use the same answer even when the evidence changes.",
            ],
        )
    if variant == 2:
        return _make_quiz_question(
            index=index,
            concept_title=display_title,
            source_section_id=source_section_id,
            question=f"A result changes after one assumption in the case changes. What should the learner do with {display_title}?",
            options=[
                "Re-evaluate the conclusion and explain how the changed assumption affects the concept.",
                "Keep the original answer because assumptions do not affect analysis.",
                "Remove the concept from the explanation instead of updating the reasoning.",
                "Report both answers without explaining why they differ.",
            ],
        )
    return _make_quiz_question(
        index=index,
        concept_title=display_title,
        source_section_id=source_section_id,
        question=f"In {module_title}, which statement correctly applies {display_title}?",
        options=[
            definition,
            f"{display_title} can be used without checking definitions, evidence, or assumptions.",
            f"{display_title} only matters as a standalone vocabulary word.",
            f"{display_title} should be ignored when solving module problems.",
        ],
    )


def _quiz_bad_template_phrase_count(questions: list[dict[str, Any]]) -> int:
    count = 0
    for question in questions:
        text = " ".join(
            [
                str(question.get("question") or ""),
                *[str(option) for option in question.get("options", []) if isinstance(question.get("options"), list)],
            ]
        ).lower()
        if any(phrase in text for phrase in BAD_QUIZ_TEMPLATE_PHRASES):
            count += 1
    return count


def _target_concepts_from_assessment_plan(assessment_plan: dict[str, Any]) -> list[dict[str, Any]]:
    target_concepts = _items(assessment_plan.get("targetConcepts"))
    return target_concepts or _items(assessment_plan.get("taughtConcepts"))


def _target_concept_ids_from_assessment_plan(assessment_plan: dict[str, Any]) -> list[str]:
    plan_ids = _strings(assessment_plan.get("targetConceptIds"))
    if plan_ids:
        return _unique_strings([_stable_concept_id(concept_id) for concept_id in plan_ids])
    return _concept_ids(_target_concepts_from_assessment_plan(assessment_plan))


def _concept_ids_from_quiz_questions(questions: list[dict[str, Any]]) -> list[str]:
    values: list[str] = []
    for question in questions:
        values.extend(_strings(question.get("conceptIds")))
        concept_id = str(question.get("conceptId") or "").strip()
        if concept_id:
            values.append(concept_id)
    return _unique_strings([_stable_concept_id(value) for value in values])


def _concept_ids_from_project_blocks(project_blocks: list[dict[str, Any]]) -> list[str]:
    values: list[str] = []
    for block in project_blocks:
        values.extend(_strings(block.get("coveredConceptIds")))
        values.extend(_strings(block.get("conceptIds")))
        values.extend(_strings(block.get("targetConceptIds")))
    return _unique_strings([_stable_concept_id(value) for value in values])


def _coverage_ratio(covered_ids: list[str], target_ids: list[str]) -> float:
    if not target_ids:
        return 1.0
    covered = {_stable_concept_id(value) for value in covered_ids if str(value or "").strip()}
    target = {_stable_concept_id(value) for value in target_ids if str(value or "").strip()}
    if not target:
        return 1.0
    return round(len(covered & target) / len(target), 4)


def _compact_assessment_target_concepts(assessment_plan: dict[str, Any]) -> list[dict[str, Any]]:
    compact: list[dict[str, Any]] = []
    seen: set[str] = set()
    for concept in _target_concepts_from_assessment_plan(assessment_plan):
        title = _concept_title(concept, "concept")
        concept_id = _stable_concept_id(title)
        if concept_id in seen:
            continue
        seen.add(concept_id)
        row: dict[str, Any] = {"id": concept_id, "title": title}
        source_section_id = str(concept.get("sourceSectionId") or "").strip()
        if source_section_id:
            row["sourceSectionId"] = source_section_id
        compact.append(row)
    return compact


def _compact_assessment_spec(spec: Any) -> dict[str, Any] | None:
    if not isinstance(spec, dict):
        return None
    return {
        key: value
        for key, value in spec.items()
        if value is not None or key in {"timeLimitSeconds"}
    }


def _section_assessment_plan_metadata(
    assessment_plan: dict[str, Any],
    *,
    assessed_concept_ids: list[str],
    content_coverage_ratio: float,
    assessment_subworkflow_report: dict[str, Any] | None,
) -> dict[str, Any]:
    metadata: dict[str, Any] = {
        "contractVersion": "module-apply-assessment-plan-v1",
        "assessmentKind": assessment_plan.get("assessmentKind"),
        "assessmentScale": assessment_plan.get("assessmentScale"),
        "coverageScope": assessment_plan.get("coverageScope"),
        "minimumContentCoverageRatio": _bounded_ratio(
            assessment_plan.get("minimumContentCoverageRatio"),
            DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO,
        ),
        "contentCoverageRatio": content_coverage_ratio,
        "targetSectionIds": _strings(assessment_plan.get("targetSectionIds")),
        "targetConceptIds": _target_concept_ids_from_assessment_plan(assessment_plan),
        "targetCoverageItemIds": _strings(assessment_plan.get("targetCoverageItemIds")),
        "targetConcepts": _compact_assessment_target_concepts(assessment_plan),
        "assessedConceptIds": _unique_strings([_stable_concept_id(value) for value in assessed_concept_ids]),
    }
    quiz_spec = _compact_assessment_spec(assessment_plan.get("quizSpec"))
    if quiz_spec is not None:
        metadata["quizSpec"] = quiz_spec
    project_spec = _compact_assessment_spec(assessment_plan.get("projectSpec"))
    if project_spec is not None:
        metadata["projectSpec"] = project_spec
    if assessment_subworkflow_report is not None:
        metadata["subWorkflow"] = {
            "contractVersion": assessment_subworkflow_report.get("contractVersion"),
            "stage": assessment_subworkflow_report.get("stage"),
            "status": assessment_subworkflow_report.get("status"),
        }
    return metadata


def _draft_module_quiz_section(*, module_id: str, module_title: str, concepts: list[dict[str, Any]], question_target: int) -> dict[str, Any]:
    question_concepts = concepts or [
        {
            "title": module_title,
            "description": f"Use the core ideas from {module_title} in context.",
            "sourceSectionId": "",
        }
    ]
    questions = [
        _quiz_question_for_concept(question_concepts[index % len(question_concepts)], index=index, module_title=module_title)
        for index in range(max(10, question_target))
    ]
    return {
        "id": f"{module_id}-apply",
        "title": f"Apply: {module_title}",
        "pageType": "apply",
        "sectionType": "assessment",
        "content": [{"type": "quiz", "questions": questions}],
    }


def run_module_quiz_assessment_workflow(module_outline: dict[str, Any], assessment_plan: dict[str, Any]) -> dict[str, Any]:
    module_id = str(assessment_plan.get("moduleId") or module_outline.get("id") or "module")
    module_title = str(assessment_plan.get("moduleTitle") or module_outline.get("title") or "Module")
    concepts = _target_concepts_from_assessment_plan(assessment_plan)
    quiz_spec = assessment_plan.get("quizSpec") if isinstance(assessment_plan.get("quizSpec"), dict) else {}
    question_target = int(quiz_spec.get("questionCount") or assessment_plan.get("questionTarget") or max(10, len(concepts)))
    section = _draft_module_quiz_section(
        module_id=module_id,
        module_title=module_title,
        concepts=concepts,
        question_target=question_target,
    )
    quiz_blocks = [block for block in _items(section.get("content")) if block.get("type") == "quiz"]
    questions = [question for block in quiz_blocks for question in _quiz_questions(block)]
    valid_question_count = _valid_quiz_question_count(questions)
    bad_phrase_count = _quiz_bad_template_phrase_count(questions)
    target_concept_ids = _target_concept_ids_from_assessment_plan(assessment_plan)
    assessed_concept_ids = _concept_ids_from_quiz_questions(questions)
    content_coverage_ratio = _coverage_ratio(assessed_concept_ids, target_concept_ids)
    minimum_coverage_ratio = _bounded_ratio(
        assessment_plan.get("minimumContentCoverageRatio"),
        DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO,
    )
    issues: list[dict[str, Any]] = []
    if len(questions) < 10:
        issues.append(_issue("error", "Quiz generation produced fewer than 10 questions.", "content[].questions"))
    if valid_question_count != len(questions):
        issues.append(_issue("error", "Quiz generation produced invalid question payloads.", "content[].questions"))
    if bad_phrase_count:
        issues.append(_issue("error", "Quiz generation reused generic mastery-template wording.", "content[].questions"))
    if content_coverage_ratio < minimum_coverage_ratio:
        issues.append(_issue("error", "Quiz generation did not cover enough target content.", "assessmentPlan.minimumContentCoverageRatio"))
    return _workflow_result(
        stage="module_quiz_assessment_generation",
        contract_version=MODULE_QUIZ_ASSESSMENT_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "questionTarget": question_target,
            "questionCount": len(questions),
            "validQuestionCount": valid_question_count,
            "badTemplatePhraseCount": bad_phrase_count,
            "taughtConceptCount": len(concepts),
            "targetConceptCount": len(target_concept_ids),
            "assessedConceptCount": len(set(assessed_concept_ids) & set(target_concept_ids)),
            "contentCoverageRatio": content_coverage_ratio,
            "minimumContentCoverageRatio": minimum_coverage_ratio,
            "coverageScope": assessment_plan.get("coverageScope"),
        },
        artifacts={"section": section, "assessmentPlan": assessment_plan},
    )


def run_module_project_assessment_workflow(module_outline: dict[str, Any], assessment_plan: dict[str, Any]) -> dict[str, Any]:
    module_id = str(assessment_plan.get("moduleId") or module_outline.get("id") or "module")
    module_title = str(assessment_plan.get("moduleTitle") or module_outline.get("title") or "Module")
    concepts = _target_concepts_from_assessment_plan(assessment_plan)
    concept_titles = [_concept_title(concept, module_title) for concept in concepts[:6]]
    target_concept_ids = _target_concept_ids_from_assessment_plan(assessment_plan)
    project_spec = assessment_plan.get("projectSpec") if isinstance(assessment_plan.get("projectSpec"), dict) else {}
    submission_type = str(project_spec.get("submissionType") or "text").strip() or "text"
    focus = ", ".join(concept_titles) or module_title
    project_block = {
        "type": "project",
        "title": f"{module_title} applied project",
        "coveredConceptIds": target_concept_ids,
        "coverageScope": assessment_plan.get("coverageScope"),
        "instructions": (
            f"Create a short applied artifact that uses {focus}. State the problem, show the method, "
            "include the worked evidence or calculation, and explain what the result means."
        ),
        "artifactType": "written-response",
        "requiredEvidence": [
            "Problem statement or scenario",
            "Method, calculation, model, or design choice",
            "Result with interpretation",
            "Brief reflection on assumptions or limitations",
        ],
        "submission": {"submissionType": submission_type, "submissionMethods": [submission_type]},
        "rubric": {
            "title": f"{module_title} project rubric",
            "criteria": [
                {"id": "concept-use", "title": "Concept use", "description": "Uses the module concepts correctly.", "points": 4},
                {"id": "evidence", "title": "Evidence", "description": "Shows calculations, observations, or decisions that support the result.", "points": 4},
                {"id": "interpretation", "title": "Interpretation", "description": "Explains what the result means and names assumptions.", "points": 2},
            ],
        },
        "graderWorkflow": {
            "grader": "agent",
            "status": "ready",
            "allowedContext": ["course", "module", "filled_lesson_sections"],
            "feedbackPolicy": "Return criterion-level feedback and one next step.",
        },
    }
    section = {
        "id": f"{module_id}-apply",
        "title": f"Apply: {module_title}",
        "pageType": "apply",
        "sectionType": "project",
        "content": [project_block],
    }
    issues: list[dict[str, Any]] = []
    project_coverage_ratio = _coverage_ratio(_strings(project_block.get("coveredConceptIds")), target_concept_ids)
    minimum_coverage_ratio = _bounded_ratio(
        assessment_plan.get("minimumContentCoverageRatio"),
        DEFAULT_ASSESSMENT_MIN_CONTENT_COVERAGE_RATIO,
    )
    if not concepts:
        issues.append(_issue("error", "Project generation needs taught concepts from filled lessons.", "assessmentPlan.taughtConcepts"))
    if not project_block["requiredEvidence"]:
        issues.append(_issue("error", "Project generation must name required evidence.", "content[].requiredEvidence"))
    if project_coverage_ratio < minimum_coverage_ratio:
        issues.append(_issue("error", "Project generation did not cover enough target content.", "assessmentPlan.minimumContentCoverageRatio"))
    return _workflow_result(
        stage="module_project_assessment_generation",
        contract_version=MODULE_PROJECT_ASSESSMENT_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "projectBlockCount": 1,
            "requiredEvidenceCount": len(project_block["requiredEvidence"]),
            "rubricCriterionCount": len(project_block["rubric"]["criteria"]),
            "taughtConceptCount": len(concepts),
            "targetConceptCount": len(target_concept_ids),
            "coveredConceptCount": len(target_concept_ids),
            "contentCoverageRatio": project_coverage_ratio,
            "minimumContentCoverageRatio": minimum_coverage_ratio,
            "coverageScope": assessment_plan.get("coverageScope"),
        },
        artifacts={"section": section, "assessmentPlan": assessment_plan},
    )


def _quiz_questions(block: dict[str, Any]) -> list[dict[str, Any]]:
    raw_questions = block.get("questions") if isinstance(block.get("questions"), list) else block.get("questionBank")
    return _items(raw_questions)


def _valid_quiz_question_count(questions: list[dict[str, Any]]) -> int:
    valid_count = 0
    for question in questions:
        options = question.get("options")
        answers = question.get("answers")
        if (
            str(question.get("question") or "").strip()
            and isinstance(options, list)
            and len(options) >= 2
            and isinstance(answers, list)
            and answers
            and all(isinstance(answer, int) and 0 <= answer < len(options) for answer in answers)
        ):
            valid_count += 1
    return valid_count
