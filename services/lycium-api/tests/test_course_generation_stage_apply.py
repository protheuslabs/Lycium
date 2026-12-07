from __future__ import annotations

from app.course_generation_stage_workflows import (
    MODULE_ASSESSMENT_PLAN_CONTRACT,
    MODULE_APPLY_SECTION_CONTRACT,
    MODULE_PROJECT_ASSESSMENT_CONTRACT,
    MODULE_QUIZ_ASSESSMENT_CONTRACT,
    run_course_module_outline_workflow,
    run_module_assessment_plan_workflow,
    run_module_apply_section_workflow,
    run_module_project_assessment_workflow,
    run_module_quiz_assessment_workflow,
    run_module_section_plan_workflow,
    run_section_fill_workflow,
)

from stage_workflow_fixtures import (
    _source_packet,
)


def test_module_apply_section_workflow_generates_assessment_from_filled_lessons() -> None:
    outline = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=1,
        sections_per_module=2,
    )["artifacts"]["outline"]
    module_outline = outline["modules"][0]
    section_plan_result = run_module_section_plan_workflow(module_outline)
    filled_lessons = [
        run_section_fill_workflow(
            section_plan,
            planned_section=planned_section,
            module_outline=section_plan_result["artifacts"]["plannedModule"],
        )["artifacts"]["section"]
        for section_plan, planned_section in zip(
            section_plan_result["artifacts"]["sectionPlans"],
            section_plan_result["artifacts"]["plannedSections"],
            strict=True,
        )
    ]

    result = run_module_apply_section_workflow(module_outline, filled_lessons)

    assert result["contractVersion"] == MODULE_APPLY_SECTION_CONTRACT
    assert result["stage"] == "module_apply_section_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["lessonSectionCount"] == 2
    assert result["metrics"]["taughtConceptCount"] >= 2
    assert result["metrics"]["assessedConceptCount"] >= 2
    assert result["metrics"]["questionCount"] == 10
    assert result["metrics"]["validQuestionCount"] == 10
    assert result["metrics"]["badTemplatePhraseCount"] == 0
    assert result["metrics"]["contentCoverageRatio"] >= 0.7
    assert result["metrics"]["minimumContentCoverageRatio"] == 0.7
    assert result["metrics"]["coverageScope"] == "current_module"
    assert result["metrics"]["sourceIdCount"] == 0
    assert result["metrics"]["generatedFromFilledLessons"] is True
    assert result["metrics"]["assessmentKind"] == "quiz"
    assert result["metrics"]["assessmentPlanStatus"] == "passed"
    assert result["metrics"]["assessmentSubWorkflowStatus"] == "passed"
    section = result["artifacts"]["section"]
    quiz = section["content"][0]
    assert section["pageType"] == "apply"
    assert section["sectionType"] == "assessment"
    assert "sourceIds" not in section
    assert section["metadata"]["generationOutline"]["role"] == "assessment"
    assert section["metadata"]["generationOutline"]["planningSource"] == "module_apply_section_workflow"
    assessment_metadata = section["metadata"]["assessmentPlan"]
    assert assessment_metadata["contractVersion"] == "module-apply-assessment-plan-v1"
    assert assessment_metadata["assessmentKind"] == "quiz"
    assert assessment_metadata["coverageScope"] == "current_module"
    assert assessment_metadata["minimumContentCoverageRatio"] == 0.7
    assert assessment_metadata["contentCoverageRatio"] >= 0.7
    assert assessment_metadata["quizSpec"]["questionCount"] == 10
    assert assessment_metadata["quizSpec"]["multipleAnswerRatio"] == 0
    assert assessment_metadata["targetConceptIds"]
    assert assessment_metadata["assessedConceptIds"]
    assert quiz["type"] == "quiz"
    assert "sourceIds" not in quiz
    assert len(quiz["questions"]) == 10
    assert all(question["answers"] == [0] for question in quiz["questions"])
    assert all("sourceIds" not in question for question in quiz["questions"])
    quiz_text = " ".join(
        [question["question"] for question in quiz["questions"]]
        + [option for question in quiz["questions"] for option in question["options"]]
    ).lower()
    assert "which answer best demonstrates mastery" not in quiz_text
    assert "memorize the label" not in quiz_text
    assert result["artifacts"]["assessmentPlanReport"]["contractVersion"] == MODULE_ASSESSMENT_PLAN_CONTRACT
    assert result["artifacts"]["assessmentSubWorkflowReport"]["contractVersion"] == MODULE_QUIZ_ASSESSMENT_CONTRACT
    assessment_plan = result["artifacts"]["assessmentPlan"]
    assert assessment_plan["minimumContentCoverageRatio"] == 0.7
    assert assessment_plan["coverageScope"] == "current_module"
    assert assessment_plan["quizSpec"]["questionCount"] == 10
    assert assessment_plan["quizSpec"]["multipleAnswerRatio"] == 0
    assert assessment_plan["targetConceptIds"]


def test_module_apply_section_workflow_generates_prompt_grounded_quiz_questions() -> None:
    module_outline = {
        "id": "macro-m1",
        "title": "Module 1: GDP, inflation, unemployment, and aggregate demand",
    }
    filled_lessons = [
        {
            "id": "macro-m1-s1",
            "title": "GDP and national income accounting",
            "pageType": "learn",
            "sectionType": "lesson",
            "content": [
                {"type": "text", "value": "Students compare output, income, and expenditure approaches to measuring economic activity."},
                {"type": "heading", "title": "Concepts introduced"},
                {"type": "conceptCard", "title": "Gross Domestic Product", "description": "The market value of final goods and services produced in an economy over a period."},
                {"type": "conceptCard", "title": "National Income Accounting", "description": "The framework for measuring production, spending, and income in an economy."},
                {"type": "conceptCard", "title": "Real GDP", "description": "Output adjusted for price changes so production can be compared across time."},
            ],
        },
        {
            "id": "macro-m1-s2",
            "title": "Inflation, labor markets, and aggregate demand",
            "pageType": "learn",
            "sectionType": "lesson",
            "content": [
                {"type": "text", "value": "Students interpret price indexes, unemployment measures, and demand shocks."},
                {"type": "heading", "title": "Concepts introduced"},
                {"type": "conceptCard", "title": "Inflation", "description": "A sustained increase in the overall price level."},
                {"type": "conceptCard", "title": "Price Index", "description": "A normalized measure used to compare prices across periods."},
                {"type": "conceptCard", "title": "Unemployment Rate", "description": "The share of the labor force that is jobless and actively seeking work."},
                {"type": "conceptCard", "title": "Aggregate Demand", "description": "Total planned spending on domestic output at different price levels."},
                {"type": "conceptCard", "title": "Aggregate Supply", "description": "The relationship between price level and the quantity of output firms supply."},
                {"type": "conceptCard", "title": "Fiscal Policy", "description": "Government tax and spending choices used to influence aggregate demand."},
            ],
        },
    ]

    plan_report = run_module_assessment_plan_workflow(module_outline, filled_lessons)
    quiz_report = run_module_quiz_assessment_workflow(module_outline, plan_report["artifacts"]["assessmentPlan"])
    apply_report = run_module_apply_section_workflow(module_outline, filled_lessons)

    assert plan_report["status"] == "passed"
    assert plan_report["artifacts"]["assessmentPlan"]["assessmentKind"] == "quiz"
    assert plan_report["artifacts"]["assessmentPlan"]["minimumContentCoverageRatio"] == 0.7
    assert plan_report["artifacts"]["assessmentPlan"]["coverageScope"] == "current_module"
    assert len(plan_report["artifacts"]["assessmentPlan"]["targetConceptIds"]) == 9
    assert quiz_report["contractVersion"] == MODULE_QUIZ_ASSESSMENT_CONTRACT
    assert quiz_report["status"] == "passed"
    assert quiz_report["metrics"]["contentCoverageRatio"] >= 0.7
    assert apply_report["status"] == "passed"
    assert apply_report["metrics"]["contentCoverageRatio"] >= 0.7
    assessment_metadata = apply_report["artifacts"]["section"]["metadata"]["assessmentPlan"]
    assert assessment_metadata["coverageScope"] == "current_module"
    assert assessment_metadata["minimumContentCoverageRatio"] == 0.7
    assert assessment_metadata["contentCoverageRatio"] >= 0.7
    assert len(assessment_metadata["targetConcepts"]) == 9
    quiz = apply_report["artifacts"]["section"]["content"][0]
    questions = quiz["questions"]
    quiz_text = " ".join(
        [question["question"] for question in questions]
        + [option for question in questions for option in question["options"]]
    ).lower()

    assert len(questions) == 10
    assert "which answer best demonstrates mastery" not in quiz_text
    assert "source-backed evidence" not in quiz_text
    assert "memorize the label" not in quiz_text
    assert "assess an unrelated idea" not in quiz_text
    assert "gross domestic product" in quiz_text
    assert "inflation" in quiz_text
    assert "aggregate demand" in quiz_text
    assert "stoichiometry" not in quiz_text
    assert "2 h2" not in quiz_text


def test_module_quiz_assessment_workflow_blocks_low_content_coverage() -> None:
    target_concepts = [
        {"title": f"Concept {index}", "description": f"Definition for concept {index}."}
        for index in range(1, 21)
    ]
    assessment_plan = {
        "contractVersion": "module-assessment-plan-v1",
        "moduleId": "coverage-m1",
        "moduleTitle": "Module 1: Coverage Test",
        "assessmentKind": "quiz",
        "assessmentScale": "module_check",
        "coverageScope": "current_module",
        "minimumContentCoverageRatio": 0.7,
        "targetConceptIds": [f"concept-{index}" for index in range(1, 21)],
        "targetConcepts": target_concepts,
        "quizSpec": {
            "questionCount": 10,
            "timeLimitSeconds": None,
            "multipleAnswerRatio": 0,
            "questionTypes": ["single_answer"],
        },
    }

    result = run_module_quiz_assessment_workflow({"id": "coverage-m1", "title": "Module 1: Coverage Test"}, assessment_plan)

    assert result["status"] == "failed"
    assert result["metrics"]["questionCount"] == 10
    assert result["metrics"]["targetConceptCount"] == 20
    assert result["metrics"]["contentCoverageRatio"] == 0.5
    assert any(issue["location"] == "assessmentPlan.minimumContentCoverageRatio" for issue in result["issues"])


def test_module_apply_section_workflow_routes_project_modules_to_project_subworkflow() -> None:
    module_outline = {
        "id": "design-capstone",
        "title": "Module 12: Capstone engineering design project",
    }
    filled_lessons = [
        {
            "id": "design-capstone-s1",
            "title": "Design tradeoffs",
            "pageType": "learn",
            "sectionType": "lesson",
            "content": [
                {"type": "text", "value": "Students compare constraints, evidence, and tradeoffs."},
                {"type": "heading", "title": "Concepts introduced"},
                {"type": "conceptCard", "title": "Design Constraint", "description": "A requirement that limits acceptable solutions."},
                {"type": "conceptCard", "title": "Tradeoff", "description": "A choice that improves one criterion while weakening another."},
            ],
        }
    ]

    plan_report = run_module_assessment_plan_workflow(module_outline, filled_lessons, module_number=12, total_module_count=12)
    project_report = run_module_project_assessment_workflow(module_outline, plan_report["artifacts"]["assessmentPlan"])
    apply_report = run_module_apply_section_workflow(module_outline, filled_lessons, module_number=12, total_module_count=12)

    assert plan_report["artifacts"]["assessmentPlan"]["assessmentKind"] == "project"
    assert plan_report["artifacts"]["assessmentPlan"]["assessmentScale"] == "final"
    assert plan_report["artifacts"]["assessmentPlan"]["coverageScope"] == "entire_course"
    assert plan_report["artifacts"]["assessmentPlan"]["projectSpec"]["submissionType"] == "text"
    assert project_report["contractVersion"] == MODULE_PROJECT_ASSESSMENT_CONTRACT
    assert project_report["status"] == "passed"
    assert project_report["metrics"]["contentCoverageRatio"] >= 0.7
    assert apply_report["status"] == "passed"
    assert apply_report["metrics"]["assessmentKind"] == "project"
    assert apply_report["metrics"]["contentCoverageRatio"] >= 0.7
    section = apply_report["artifacts"]["section"]
    assert section["pageType"] == "apply"
    assert section["sectionType"] == "project"
    assessment_metadata = section["metadata"]["assessmentPlan"]
    assert assessment_metadata["assessmentKind"] == "project"
    assert assessment_metadata["assessmentScale"] == "final"
    assert assessment_metadata["coverageScope"] == "entire_course"
    assert assessment_metadata["minimumContentCoverageRatio"] == 0.7
    assert assessment_metadata["projectSpec"]["submissionType"] == "text"
    assert section["content"][0]["type"] == "project"
    assert section["content"][0]["submission"]["submissionType"] == "text"
    assert len(section["content"][0]["rubric"]["criteria"]) == 3
    assert "sourceIds" not in section


def test_module_apply_section_workflow_blocks_empty_assessment_payload() -> None:
    outline = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=1,
        sections_per_module=2,
    )["artifacts"]["outline"]
    module_outline = outline["modules"][0]
    section_plan_result = run_module_section_plan_workflow(module_outline)
    filled_lessons = [
        run_section_fill_workflow(section_plan, module_outline=module_outline)["artifacts"]["section"]
        for section_plan in section_plan_result["artifacts"]["sectionPlans"]
    ]

    result = run_module_apply_section_workflow(
        module_outline,
        filled_lessons,
        generated_section={
            "id": f"{module_outline['id']}-apply",
            "title": f"Apply: {module_outline['title']}",
            "pageType": "apply",
            "sectionType": "assessment",
            "sourceIds": module_outline["sourceIds"],
            "content": [],
        },
    )

    assert result["status"] == "failed"
    assert result["metrics"]["generatedFromFilledLessons"] is False
    assert result["metrics"]["contentBlockCount"] == 0
    assert any(issue["location"] == "content" for issue in result["issues"])
    assert "sourceIds" not in result["artifacts"]["section"]
