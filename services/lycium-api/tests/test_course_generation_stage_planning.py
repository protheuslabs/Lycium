from __future__ import annotations

from app.course_generation_stage_workflows import (
    COURSE_MODULE_OUTLINE_CONTRACT,
    COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT,
    MODULE_SECTION_PLAN_CONTRACT,
    run_course_module_outline_workflow,
    run_module_section_plan_workflow,
)

from stage_workflow_fixtures import (
    _source_packet,
)


def test_course_module_outline_workflow_is_testable_from_source_packet() -> None:
    result = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=2,
        sections_per_module=2,
    )

    assert result["contractVersion"] == COURSE_MODULE_OUTLINE_CONTRACT
    assert result["stage"] == "course_module_outline_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["moduleCount"] == 2
    assert result["metrics"]["sectionOutlineCount"] == 0
    assert result["metrics"]["embeddedSectionOutlineCount"] == 0
    assert result["metrics"]["sourceDocumentCount"] == 1
    assert result["metrics"]["outlineQualityStatus"] == "passed"
    assert result["metrics"]["outlineQualityReasonCount"] == 0
    assert result["metrics"]["sourceMappedModuleCount"] == 2
    assert result["metrics"]["sourceMappedSectionCount"] == 0
    outline = result["artifacts"]["outline"]
    quality = result["artifacts"]["outlineQualityReport"]
    assert outline["contractVersion"] == "course-outline-from-source-packet-v1"
    assert outline["modules"][0]["sourceIds"] == ["source-motion"]
    assert outline["modules"][0]["targetSectionCount"] == 2
    assert "sections" not in outline["modules"][0]
    assert quality["contractVersion"] == COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT
    assert quality["passed"] is True
    assert quality["metrics"]["sourcePacketContractVersion"] == "source-packet-v1"
    assert quality["metrics"]["sourcePacketQualityStatus"] == "usable"
    assert quality["metrics"]["sourceMappedModuleCount"] == 2
    assert quality["metrics"]["sourceMappedSectionCount"] == 0
    assert quality["metrics"]["objectiveModuleCount"] == 2
    assert quality["metrics"]["conceptModuleCount"] == 2
    assert quality["metrics"]["materializedContentPayloadCount"] == 0
    assert quality["policy"] == {
        "materializesLearnerContent": False,
        "requiresSourcePacketWhenProvided": True,
        "createsSectionPlans": False,
        "sectionPlansCreatedBy": "module-section-plan-workflow-v1",
        "requiresModuleObjectives": True,
        "requiresModuleConcepts": True,
        "requiresSourceMappingWhenSourcePacketProvided": True,
        "requiresCoverageAssignmentWhenChecklistProvided": True,
    }
    assert all(module["status"] == "passed" for module in quality["moduleProfiles"])


def test_course_module_outline_workflow_checks_model_module_limits_without_requiring_the_limit() -> None:
    modules = [
        {"id": "m1", "title": "Triangle ratios", "learningObjectives": ["Apply right triangle ratios."], "conceptKeywords": ["sine"]},
        {"id": "m2", "title": "Solving oblique triangles", "learningObjectives": ["Use the law of cosines."], "conceptKeywords": ["law of cosines"]},
    ]
    outline = {"modules": modules}
    within_limit = run_course_module_outline_workflow(outline=outline, desired_module_count=6, module_count_is_limit=True)
    above_limit = run_course_module_outline_workflow(outline=outline, desired_module_count=1, module_count_is_limit=True)
    target = run_course_module_outline_workflow(outline=outline, desired_module_count=6)

    assert within_limit["status"] == "passed"
    assert within_limit["artifacts"]["outlineQualityReport"]["metrics"]["maximumModuleCount"] == 6
    assert above_limit["status"] == "failed"
    assert "module_count_above_limit" in above_limit["artifacts"]["outlineQualityReport"]["reasons"]
    assert "module_count_below_requested_count" in target["artifacts"]["outlineQualityReport"]["warnings"]


def test_course_module_outline_workflow_blocks_weak_source_packet() -> None:
    weak_packet = {
        "contract_version": "source-packet-v1",
        "quality": {
            "status": "blocked",
            "conceptCoverageRatio": 0.25,
            "uncoveredConceptCandidates": ["momentum", "energy"],
        },
        "source_documents": [
            {
                "courseSourceId": "source-thin",
                "title": "Thin mechanics notes",
                "text": "Velocity definition only.",
            }
        ],
    }

    result = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=weak_packet,
        desired_module_count=2,
        sections_per_module=2,
    )

    quality = result["artifacts"]["outlineQualityReport"]

    assert result["status"] == "failed"
    assert quality["passed"] is False
    assert "source_packet_not_usable" in quality["reasons"]
    assert "source_packet_concept_coverage_below_policy" in quality["reasons"]
    assert any(issue["location"] == "outlineQualityReport.reasons" for issue in result["issues"])


def test_course_module_outline_workflow_blocks_materialized_or_thin_outlines() -> None:
    outline = {
        "contractVersion": "course-outline-from-source-packet-v1",
        "modules": [
            {
                "id": "module-1",
                "title": "",
                "sections": [
                    {
                        "id": "section-1",
                        "title": "Only a title",
                        "content": [{"type": "text", "value": "This is already lesson content."}],
                    }
                ],
            }
        ],
    }

    result = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=2,
        sections_per_module=2,
        outline=outline,
    )

    quality = result["artifacts"]["outlineQualityReport"]

    assert result["status"] == "failed"
    assert quality["passed"] is False
    assert "module_1_module_title_missing" in quality["reasons"]
    assert "module_1_module_objectives_missing" in quality["reasons"]
    assert "module_1_module_concepts_missing" in quality["reasons"]
    assert "module_1_module_source_ids_missing" in quality["reasons"]
    assert "module_1_materialized_content_payload_present" in quality["reasons"]
    assert "module_1_section_1_section_objectives_missing" in quality["reasons"]
    assert "module_1_section_1_section_concepts_missing" in quality["reasons"]
    assert "module_1_section_1_section_source_ids_missing" in quality["reasons"]


def test_module_section_plan_workflow_extracts_lesson_plans() -> None:
    outline = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=1,
        sections_per_module=3,
    )["artifacts"]["outline"]

    result = run_module_section_plan_workflow(outline["modules"][0])

    assert result["contractVersion"] == MODULE_SECTION_PLAN_CONTRACT
    assert result["stage"] == "module_section_plan_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["sectionPlanCount"] == 3
    assert result["metrics"]["targetSectionCount"] == 3
    assert result["metrics"]["generatedFromModuleOutline"] is True
    assert result["metrics"]["plannedSectionCount"] == 3
    assert result["artifacts"]["sectionPlans"][0]["contractVersion"] == "section-generation-outline-v1"
    assert result["artifacts"]["sectionPlans"][0]["pageType"] == "learn"
    assert result["artifacts"]["sectionPlans"][0]["description"]
    assert result["artifacts"]["sectionPlans"][0]["sourceIds"] == ["source-motion"]
    assert result["artifacts"]["sectionPlans"][0]["conceptKeywords"]
    assert result["artifacts"]["sectionPlans"][0]["learningObjectives"]
    assert result["artifacts"]["plannedModule"]["sections"] == result["artifacts"]["plannedSections"]
    assert result["artifacts"]["plannedCourse"]["modules"][0] == result["artifacts"]["plannedModule"]
    assert result["artifacts"]["plannedSections"][0]["content"] == []
    assert result["artifacts"]["plannedSections"][0]["sourceIds"] == []
    assert result["artifacts"]["plannedSections"][0]["description"] == result["artifacts"]["sectionPlans"][0]["description"]
    assert (
        result["artifacts"]["plannedSections"][0]["metadata"]["generationOutline"]["plannedDescription"]
        == result["artifacts"]["sectionPlans"][0]["description"]
    )
    assert result["artifacts"]["plannedSections"][0]["metadata"]["generationOutline"]["candidateSourceIds"] == ["source-motion"]
    assert result["artifacts"]["plannedSections"][0]["metadata"]["generationOutline"]["contentStatus"] == "planned_empty"


def test_module_section_plan_workflow_expands_module_only_outline_without_content() -> None:
    module_outline = {
        "id": "module-data-pipelines",
        "title": "Module 1: Data Pipelines",
        "targetSectionCount": 4,
        "learning_objectives": ["Design a resilient source-backed data pipeline."],
        "concept_keywords": [
            "batch ingestion",
            "schema validation",
            "pipeline monitoring",
            "retry strategy",
        ],
        "sourceIds": ["source-pipeline", "source-ops"],
        "planningSource": "source_packet",
    }

    result = run_module_section_plan_workflow(
        module_outline,
        course={"title": "Data Engineering Course", "modules": [module_outline]},
    )
    section_plans = result["artifacts"]["sectionPlans"]

    assert result["status"] == "passed"
    assert result["metrics"]["sectionPlanCount"] == 4
    assert result["metrics"]["generatedFromModuleOutline"] is True
    assert result["metrics"]["plannedSectionCount"] == 4
    assert [plan["title"] for plan in section_plans] == [
        "Batch Ingestion Foundations",
        "Schema Validation Applied Practice",
        "Pipeline Monitoring Extension 3",
        "Retry Strategy Extension 4",
    ]
    assert len({plan["title"] for plan in section_plans}) == 4
    assert all(plan["description"].startswith("Planning reference for content generation") for plan in section_plans)
    assert all(plan["sourceIds"] == ["source-pipeline", "source-ops"] for plan in section_plans)
    assert all(plan["conceptKeywords"] for plan in section_plans)
    assert all(plan["learningObjectives"] for plan in section_plans)
    assert all(
        not {"content", "blocks", "body", "markdown", "html"}.intersection(plan)
        for plan in section_plans
    )
    assert result["artifacts"]["plannedModule"]["sections"]
    assert all(section["content"] == [] for section in result["artifacts"]["plannedModule"]["sections"])
    assert all(section["description"] for section in result["artifacts"]["plannedModule"]["sections"])
    assert result["artifacts"]["plannedCourse"]["title"] == "Data Engineering Course"
    assert result["artifacts"]["plannedCourse"]["modules"][0]["sections"] == result["artifacts"]["plannedSections"]


def test_module_section_plan_workflow_respects_desired_count_override() -> None:
    module_outline = {
        "id": "module-risk",
        "title": "Module 1: Risk Controls",
        "targetSectionCount": 5,
        "learning_objectives": ["Explain practical risk controls."],
        "concept_keywords": ["risk register", "mitigation plan", "control review"],
        "sourceIds": ["source-risk"],
    }

    result = run_module_section_plan_workflow(module_outline, desired_section_count=2)

    assert result["status"] == "passed"
    assert result["metrics"]["sectionPlanCount"] == 2
    assert result["metrics"]["targetSectionCount"] == 2
    assert [plan["id"] for plan in result["artifacts"]["sectionPlans"]] == [
        "module-risk-section-1",
        "module-risk-section-2",
    ]


def test_module_section_plan_workflow_blocks_duplicate_embedded_lesson_titles() -> None:
    module_outline = {
        "id": "module-duplicates",
        "title": "Module 1: Duplicate Lessons",
        "sourceIds": ["source-1"],
        "sections": [
            {
                "id": "section-1",
                "title": "Repeated Lesson",
                "learning_objectives": ["Explain the first target."],
                "concept_keywords": ["first target"],
                "sourceIds": ["source-1"],
            },
            {
                "id": "section-2",
                "title": "Repeated Lesson",
                "learning_objectives": ["Explain the second target."],
                "concept_keywords": ["second target"],
                "sourceIds": ["source-1"],
            },
        ],
    }

    result = run_module_section_plan_workflow(module_outline)

    assert result["status"] == "failed"
    assert result["metrics"]["generatedFromModuleOutline"] is False
    assert any(issue["location"] == "sections[].title" for issue in result["issues"])


def test_module_section_plan_workflow_blocks_thin_embedded_lesson_plans() -> None:
    module_outline = {
        "id": "module-thin",
        "title": "Module 1: Thin Lessons",
        "sourceIds": ["source-1"],
        "sections": [{"id": "section-1", "title": "Only a title"}],
    }

    result = run_module_section_plan_workflow(module_outline)

    assert result["status"] == "failed"
    assert any(issue["location"] == "sectionPlans[1].learningObjectives" for issue in result["issues"])
    assert any(issue["location"] == "sectionPlans[1].conceptKeywords" for issue in result["issues"])
