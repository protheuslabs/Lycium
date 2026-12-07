from __future__ import annotations

from app.course_generation_stage_workflows import (
    COURSE_MODULE_OUTLINE_CONTRACT,
    COURSE_TEMPLATE_ARTIFACT_CONTRACT,
    COURSE_TEMPLATE_CONTRACT,
    COURSE_TEMPLATE_QUALITY_REPORT_CONTRACT,
    STAGE_WORKFLOW_VERSION,
    run_course_module_outline_workflow,
    run_course_template_workflow,
)

from stage_workflow_fixtures import (
    _contains_course_materialization_payload,
    _document_map_source_packet,
)


def test_course_template_workflow_returns_first_stage_handoff() -> None:
    result = run_course_template_workflow(
        prompt=(
            "Create a macroeconomics principles course covering economic measurement, gross domestic product, "
            "inflation, unemployment, aggregate demand, and monetary policy."
        ),
        level="undergrad",
        target_audience="first-year college learners",
        desired_module_count=6,
        expected_duration_minutes=1200,
        source_packet={
            "contract_version": "source-packet-v1",
            "quality": {"status": "usable", "conceptCoverageRatio": 1.0},
            "sources": [
                {"source_public_id": "source-openstax-macro", "title": "OpenStax Macroeconomics"},
                {"source_public_id": "source-bea-gdp", "title": "BEA GDP"},
            ],
        },
        category="business-management",
        department="economics",
    )

    assert result["workflowVersion"] == STAGE_WORKFLOW_VERSION
    assert result["contractVersion"] == COURSE_TEMPLATE_CONTRACT
    assert result["stage"] == "course_template_generation"
    assert result["status"] == "passed"
    template = result["artifacts"]["courseTemplate"]
    quality = result["artifacts"]["courseTemplateQualityReport"]
    required_items = template["courseCoverageChecklist"]["requiredItems"]

    assert template["contractVersion"] == COURSE_TEMPLATE_ARTIFACT_CONTRACT
    assert template["title"] == "Macroeconomics Principles Course"
    assert template["category"] == "business-management"
    assert template["department"] == "economics"
    assert template["sourceIds"] == ["source-openstax-macro", "source-bea-gdp"]
    assert template["scope"]["audience"] == "first-year college learners"
    assert template["scope"]["level"] == "undergrad"
    assert template["scope"]["evidenceMode"] == "source_packet"
    assert len(template["learningOutcomes"]) >= 3
    assert template["handoff"]["nextWorkflow"] == COURSE_MODULE_OUTLINE_CONTRACT
    assert template["handoff"]["desiredModuleCount"] == 6
    assert template["handoff"]["coverageChecklistContract"] == "course-coverage-checklist-v1"
    assert template["handoff"]["requiredCoverageItemIds"] == [item["id"] for item in required_items]
    assert {item["title"] for item in required_items} >= {
        "Economic Measurement",
        "Gross Domestic Product",
        "Inflation",
        "Unemployment",
        "Aggregate Demand",
        "Monetary Policy",
    }
    assert all(item["mustTeach"] for item in required_items)
    assert all(item["sectionPlans"] for item in required_items)
    assert "modules" not in template
    assert not _contains_course_materialization_payload(template)
    assert quality["contractVersion"] == COURSE_TEMPLATE_QUALITY_REPORT_CONTRACT
    assert quality["passed"] is True
    assert quality["metrics"]["requiredCoverageItemCount"] == len(required_items)
    assert quality["policy"]["materializesLearnerContent"] is False


def test_course_template_workflow_prefers_pdf_title_for_attachment_prompt() -> None:
    result = run_course_template_workflow(
        prompt=(
            "Create an undergraduate course based on the attached Machine Learning Systems PDF. "
            "Focus on architecture, data, training, evaluation, deployment, scaling, monitoring, "
            "and operational tradeoffs of production machine learning systems."
        ),
        level="undergrad",
        target_audience="college learners",
        desired_module_count=8,
        expected_duration_minutes=1200,
        source_packet={
            "contract_version": "source-packet-v1",
            "quality": {"status": "usable", "conceptCoverageRatio": 1.0},
            "source_documents": [
                {
                    "courseSourceId": "input-source-1",
                    "title": "Machine Learning Systems.pdf",
                    "filename": "Machine Learning Systems.pdf",
                    "url": "artifact://machine-learning-systems",
                    "text": (
                        "Machine learning systems cover data pipelines, model training, evaluation, "
                        "deployment, monitoring, scaling, reliability engineering, and production inference."
                    ),
                }
            ],
        },
        category="computing-information-sciences",
        department="artificial-intelligence",
    )

    template = result["artifacts"]["courseTemplate"]
    required_titles = {item["title"] for item in template["courseCoverageChecklist"]["requiredItems"]}
    required_title_blob = " ".join(required_titles).lower()

    assert result["status"] == "passed"
    assert template["title"] == "Machine Learning Systems"
    assert template["courseCoverageChecklist"]["source"] == "prompt_phrases"
    assert {"Architecture", "Data", "Training", "Evaluation", "Deployment"}.issubset(required_titles)
    assert "attached" not in required_title_blob
    assert "pdf" not in required_title_blob


def test_course_template_workflow_prefers_source_document_map_over_prompt_terms() -> None:
    result = run_course_template_workflow(
        prompt=(
            "Create an undergraduate course based on the attached Machine Learning Systems PDF. "
            "Focus on architecture, data, training, evaluation, deployment, scaling, monitoring, "
            "and operational tradeoffs of production machine learning systems."
        ),
        level="undergrad",
        desired_module_count=4,
        source_packet=_document_map_source_packet(),
    )

    template = result["artifacts"]["courseTemplate"]
    checklist = template["courseCoverageChecklist"]
    required_titles = [item["title"] for item in checklist["requiredItems"]]

    assert result["status"] == "passed"
    assert checklist["source"] == "source_document_map"
    assert template["sourceStructureHandoff"]["selectedEntryCount"] == 4
    assert required_titles == ["Introduction", "ML Systems", "AI Workflow", "Data Engineering"]
    assert "Abstract" not in required_titles
    assert "References" not in required_titles
    assert checklist["requiredItems"][1]["sectionPlans"][0]["title"] == "The Deployment Spectrum"
    assert checklist["requiredItems"][2]["mustTeach"][:3] == [
        "AI Workflow",
        "Understanding the ML Lifecycle",
        "Problem Definition Stage",
    ]


def test_course_module_outline_workflow_uses_template_coverage_handoff() -> None:
    template = run_course_template_workflow(
        prompt="Create a course from the Machine Learning Systems PDF.",
        level="undergrad",
        desired_module_count=3,
        source_packet=_document_map_source_packet(),
    )["artifacts"]["courseTemplate"]

    result = run_course_module_outline_workflow(
        prompt="Create a course from the Machine Learning Systems PDF.",
        source_packet=_document_map_source_packet(),
        course_template=template,
        desired_module_count=3,
        sections_per_module=2,
    )
    outline = result["artifacts"]["outline"]
    module_titles = [module["title"] for module in outline["modules"]]

    assert result["status"] == "passed"
    assert outline["provenance"]["coverageChecklistContract"] == "course-coverage-checklist-v1"
    assert outline["provenance"]["coverageRequiredItemCount"] == 4
    assert result["metrics"]["moduleAssignedCoverageItemCount"] == 4
    assert any("ML Systems" in title for title in module_titles)
    assert all(title not in {"Module 1: Training", "Module 2: Deployment"} for title in module_titles)
    assert outline["modules"][1]["sectionPlanHints"][0]["title"] == "The Deployment Spectrum"
    assert "sections" not in outline["modules"][1]


def test_course_template_workflow_blocks_empty_prompt_but_keeps_handoff_shape() -> None:
    result = run_course_template_workflow(prompt="   ", desired_module_count=3)

    assert result["contractVersion"] == COURSE_TEMPLATE_CONTRACT
    assert result["status"] == "failed"
    template = result["artifacts"]["courseTemplate"]
    quality = result["artifacts"]["courseTemplateQualityReport"]

    assert template["contractVersion"] == COURSE_TEMPLATE_ARTIFACT_CONTRACT
    assert template["handoff"]["nextWorkflow"] == COURSE_MODULE_OUTLINE_CONTRACT
    assert quality["passed"] is False
    assert "Course template needs a resolved course title." in quality["reasons"]
    assert "modules" not in template
    assert not _contains_course_materialization_payload(template)
