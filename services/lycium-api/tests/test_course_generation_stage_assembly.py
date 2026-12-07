from __future__ import annotations

from app.course_generation_stage_workflows import (
    MODULE_ASSEMBLY_CONTRACT,
    MODULE_SUMMARY_SECTION_CONTRACT,
    run_course_module_outline_workflow,
    run_module_apply_section_workflow,
    run_module_assembly_workflow,
    run_module_section_plan_workflow,
    run_module_summary_section_workflow,
    run_section_fill_workflow,
)

from stage_workflow_fixtures import (
    _source_packet,
)


def test_module_summary_section_workflow_generates_concept_inventory_from_filled_lessons() -> None:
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

    result = run_module_summary_section_workflow(module_outline, filled_lessons)

    assert result["contractVersion"] == MODULE_SUMMARY_SECTION_CONTRACT
    assert result["stage"] == "module_summary_section_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["lessonSectionCount"] == 2
    assert result["metrics"]["conceptCardCount"] >= 2
    assert result["metrics"]["sourceIdCount"] == 1
    section = result["artifacts"]["section"]
    assert section["pageType"] == "learn"
    assert section["sectionType"] == "summary"
    assert section["sourceIds"] == ["source-motion"]
    assert section["metadata"]["generationOutline"]["role"] == "summary"
    assert section["metadata"]["generationOutline"]["planningSource"] == "module_summary_section_workflow"
    assert section["content"][0]["title"] == "Module concepts"
    assert all(block["type"] != "quiz" for block in section["content"])


def test_module_assembly_workflow_reports_missing_summary_and_apply_stage() -> None:
    outline = run_course_module_outline_workflow(
        prompt="Create an introductory mechanics course",
        source_packet=_source_packet(),
        desired_module_count=1,
        sections_per_module=2,
    )["artifacts"]["outline"]
    module_outline = outline["modules"][0]
    section_plan_result = run_module_section_plan_workflow(module_outline)
    filled_sections = [
        run_section_fill_workflow(section_plan, module_outline=module_outline)["artifacts"]["section"]
        for section_plan in section_plan_result["artifacts"]["sectionPlans"]
    ]

    result = run_module_assembly_workflow(module_outline, filled_sections)

    assert result["contractVersion"] == MODULE_ASSEMBLY_CONTRACT
    assert result["stage"] == "module_assembly"
    assert result["status"] == "failed"
    assert result["metrics"]["sectionCount"] == 2
    assert any(issue["message"] == "Module assembly must end with a summary section." for issue in result["issues"])
    assert any(issue["message"] == "Module assembly has no apply/practice section yet." for issue in result["issues"])


def test_module_assembly_workflow_passes_with_filled_lesson_and_apply_sections() -> None:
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
    apply_section = run_module_apply_section_workflow(module_outline, filled_lessons)["artifacts"]["section"]
    summary_section = run_module_summary_section_workflow(module_outline, filled_lessons)["artifacts"]["section"]

    result = run_module_assembly_workflow(module_outline, [*filled_lessons, apply_section, summary_section])

    assert result["status"] == "passed"
    assert result["metrics"]["sectionCount"] == 4
    assert result["metrics"]["lessonSectionCount"] == 2
    assert result["metrics"]["applySectionCount"] == 1
    assert result["metrics"]["summarySectionCount"] == 1
    assert result["metrics"]["contentReadySectionCount"] == 4
    assert not any("apply/practice" in issue["message"] for issue in result["issues"])
    module = result["artifacts"]["module"]
    assert module["sections"][-2]["pageType"] == "apply"
    assert module["sections"][-1]["sectionType"] == "summary"


def test_instructional_methods_and_capability_gaps_survive_section_planning() -> None:
    methods = ["worked example", "guided practice"]
    gaps = [{"learningObjective": "Compare molecular geometries", "requiredCapability": "3D geometry", "blocksPublication": False, "alternative": "Use a licensed diagram"}]
    report = run_module_section_plan_workflow({
        "id": "quantities", "title": "Chemical quantities", "sourceIds": ["textbook"],
        "sections": [{"id": "moles", "title": "Amount of substance", "learningObjectives": ["Convert mass to amount"], "conceptKeywords": ["mole"], "instructionalMethods": methods, "capabilityGaps": gaps}],
    })
    assert report["status"] == "passed"
    plan = report["artifacts"]["sectionPlans"][0]
    metadata = report["artifacts"]["plannedSections"][0]["metadata"]["generationOutline"]
    assert plan["instructionalMethods"] == metadata["instructionalMethods"] == methods
    assert plan["capabilityGaps"] == metadata["capabilityGaps"] == gaps
    assert report["artifacts"]["plannedSections"][0]["content"] == []
