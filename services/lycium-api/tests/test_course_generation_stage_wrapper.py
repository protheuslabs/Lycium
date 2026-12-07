from __future__ import annotations

from app.course_build_task_resume import apply_course_build_resume_inputs
from app.course_build_tasks import transition_course_build_task_from_source_packet
from app.course_outline_from_source_packet import build_outline_from_source_packet
from app.course_generation_stage_workflows import (
    COURSE_WRAPPER_GENERATION_CONTRACT,
    COURSE_WRAPPER_QUALITY_REPORT_CONTRACT,
    run_course_module_outline_workflow,
    run_course_wrapper_generation_workflow,
    run_module_section_plan_workflow,
    run_program_generation_workflow,
)

from stage_workflow_fixtures import (
    _course_shell_from_wrapper,
    _source_packet,
)


def test_course_wrapper_generation_workflow_creates_build_tasks() -> None:
    program = run_program_generation_workflow(
        goal="data analyst portfolio pathway",
        level="professional",
        desired_course_count=5,
    )["artifacts"]["program"]

    result = run_course_wrapper_generation_workflow(program)

    assert result["contractVersion"] == COURSE_WRAPPER_GENERATION_CONTRACT
    assert result["stage"] == "course_wrapper_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["wrapperCourseCount"] > 0
    plan = result["artifacts"]["courseScaffoldPlan"]
    wrappers = result["artifacts"]["wrapperCourses"]
    wrapper = result["artifacts"]["wrapperCourses"][0]
    scaffold_cluster = plan["clusters"][0]
    scaffold_kind = scaffold_cluster["courseKinds"][0]
    task_report = plan["courseBuildTaskReport"]
    quality_report = result["artifacts"]["courseWrapperQualityReport"]
    action_plan = plan["courseShellActionPlan"]
    source_acquisition = plan["sourceAcquisitionPlan"]
    assert plan["generationPolicy"]["assemblyThresholds"]["programFromClusters"] == {
        "memberType": "cluster",
        "minimumRequired": 2,
        "recommendedMinimum": 3,
    }
    assert plan["programAssemblyReadiness"]["minimumRequired"] == 2
    assert scaffold_cluster["assemblyReadiness"]["minimumRequired"] == 3
    assert scaffold_kind["contractVersion"] == "cluster-course-kind-v1"
    assert scaffold_kind["title"]
    assert scaffold_kind["description"]
    assert scaffold_kind["action"] == "create_empty_course"
    assert scaffold_kind["status"] == "empty_course_shell"
    assert scaffold_kind["sourceStatus"] == "needs_sources"
    assert "courseWrapper" not in scaffold_kind
    assert wrapper["courseWrapper"]["contractVersion"] == "course-wrapper-v1"
    assert wrapper["activeGenerationPlan"]["contractVersion"] == "active-course-generation-plan-v1"
    assert wrapper["courseBuildTask"]["contractVersion"] == "course-build-task-v1"
    assert plan["courseWrapperQualityReport"] == quality_report
    assert quality_report["contractVersion"] == COURSE_WRAPPER_QUALITY_REPORT_CONTRACT
    assert quality_report["passed"] is True
    assert quality_report["wrapperCourseCount"] == len(wrappers)
    assert quality_report["sourceRequestCount"] == len(wrappers)
    assert quality_report["activeGenerationPlanCount"] == len(wrappers)
    assert quality_report["courseBuildTaskCount"] == len(wrappers)
    assert quality_report["materializedContentCourseCount"] == 0
    assert quality_report["policy"] == {
        "wrapperStatus": "wrapper",
        "placeholderText": "Section not yet generated",
        "nextWorkflow": "active-course-generation-plan-v1",
        "requiresSourcePacketBeforeOutline": True,
        "materializesLearnerContent": False,
    }
    assert task_report["status"] == "needs_sources"
    assert task_report["missingCourseBuildTaskCount"] == 0
    assert task_report["sourcePacketRequiredCount"] == len(wrappers)
    assert action_plan["status"] == "needs_sources"
    assert action_plan["actionCounts"]["attach_source_packet"] == len(wrappers)
    assert action_plan["sourceRequestCount"] == len(wrappers)
    assert source_acquisition["status"] == "needs_sources"
    assert source_acquisition["sourceRequestCount"] == len(wrappers)
    assert source_acquisition["sourceIndexSearchPlan"]["searchTaskCount"] >= len(wrappers)

    for row in wrappers:
        course_wrapper = row["courseWrapper"]
        active_plan = row["activeGenerationPlan"]
        build_task = row["courseBuildTask"]
        source_request = row["sourceRequest"]
        quality_profile = next(profile for profile in quality_report["profiles"] if profile["courseId"] == row["courseId"])
        assert "modules" not in row
        assert "sections" not in row
        assert "content" not in row
        assert quality_profile["contractVersion"] == "course-wrapper-quality-profile-v1"
        assert quality_profile["passed"] is True
        assert quality_profile["sourceRequestReady"] is True
        assert quality_profile["activeGenerationPlanReady"] is True
        assert quality_profile["courseBuildTaskReady"] is True
        assert quality_profile["materializesContent"] is False
        assert course_wrapper["status"] == "wrapper"
        assert course_wrapper["generationMode"] == "active_generation"
        assert "editor-native" in course_wrapper["generationPrompt"]
        assert "source-backed course" in course_wrapper["generationPrompt"]
        assert "source packet" in course_wrapper["generationPrompt"]
        assert course_wrapper["learnerPlaceholderText"] == "Section not yet generated"
        assert active_plan["status"] == "needs_sources"
        assert active_plan["mode"] == "on_demand_module_batches"
        assert active_plan["plannedModuleCount"] >= 4
        assert active_plan["batches"]
        assert build_task["status"] == "source_gathering"
        assert build_task["currentStage"] == "source_gathering"
        assert build_task["nextAction"] == "attach_source_packet"
        assert {"source_packet", "concept_source_coverage"}.issubset(set(build_task["requiredInputs"]))
        assert source_request["contractVersion"] == "course-source-request-v1"
        assert source_request["requiredConcepts"]
        assert source_request["suggestedQueries"]


def test_course_wrapper_generation_workflow_blocks_incomplete_wrapper_handoff() -> None:
    result = run_course_wrapper_generation_workflow(
        {"requirementGroups": []},
        course_scaffold_plan={
            "version": "program-course-scaffold-plan-v1",
            "clusters": [],
            "courses": [
                {
                    "clusterId": "cluster-broken",
                    "requirementId": "req-broken",
                    "courseId": "broken-course",
                    "title": "Broken Course",
                    "action": "create_empty_course",
                    "status": "needs_course_buildout",
                    "courseBuildTask": {
                        "contractVersion": "course-build-task-v1",
                        "courseId": "broken-course",
                        "title": "Broken Course",
                        "status": "source_gathering",
                        "currentStage": "source_gathering",
                        "nextAction": "attach_source_packet",
                        "requiredInputs": ["source_packet"],
                    },
                }
            ],
        },
    )

    quality = result["artifacts"]["courseWrapperQualityReport"]
    profile = quality["failedProfiles"][0]

    assert result["status"] == "failed"
    assert quality["passed"] is False
    assert quality["failedCourseCount"] == 1
    assert profile["courseId"] == "broken-course"
    assert "missing_source_request" in profile["reasons"]
    assert "missing_course_wrapper" in profile["reasons"]
    assert "missing_active_generation_plan" in profile["reasons"]
    assert "course_build_task_required_inputs_invalid" in profile["reasons"]
    assert any(issue["location"] == "courseWrapperQualityReport.failedProfiles" for issue in result["issues"])


def test_course_wrapper_source_packet_transition_enables_module_outline_generation() -> None:
    program = run_program_generation_workflow(
        goal="data analyst portfolio pathway",
        level="professional",
        desired_course_count=5,
    )["artifacts"]["program"]
    wrapper_result = run_course_wrapper_generation_workflow(program)
    wrapper = wrapper_result["artifacts"]["wrapperCourses"][0]
    source_packet = _source_packet()

    transitioned_task = transition_course_build_task_from_source_packet(
        wrapper["courseBuildTask"],
        source_packet=source_packet,
    )
    outline_result = run_course_module_outline_workflow(
        prompt=wrapper["title"],
        source_packet=source_packet,
        desired_module_count=2,
        sections_per_module=2,
    )

    assert transitioned_task["status"] == "outline_ready"
    assert transitioned_task["currentStage"] == "outline_ready"
    assert transitioned_task["nextAction"] == "generate_course_outline"
    assert transitioned_task["requiredInputs"] == ["course_outline"]
    assert transitioned_task["sourcePacketTransitionReport"]["passed"] is True
    assert outline_result["status"] == "passed"
    assert outline_result["metrics"]["moduleCount"] == 2
    assert outline_result["metrics"]["embeddedSectionOutlineCount"] == 0
    outline = outline_result["artifacts"]["outline"]
    assert outline["contractVersion"] == "course-outline-from-source-packet-v1"
    assert outline["provenance"]["mode"] == "source_packet"
    assert all(module["planningSource"] == "source_packet" for module in outline["modules"])
    assert all("sections" not in module for module in outline["modules"])
    assert all(module["targetSectionCount"] == 2 for module in outline["modules"])


def test_course_wrapper_resume_inputs_advance_to_section_generation_ready() -> None:
    program = run_program_generation_workflow(
        goal="data analyst portfolio pathway",
        level="professional",
        desired_course_count=5,
    )["artifacts"]["program"]
    wrapper = run_course_wrapper_generation_workflow(program)["artifacts"]["wrapperCourses"][0]

    resumed = apply_course_build_resume_inputs(
        _course_shell_from_wrapper(wrapper),
        prompt=wrapper["courseWrapper"]["generationPrompt"],
        source_packet=_source_packet(),
        desired_module_count=2,
    )

    metadata = resumed["metadata"]
    task = metadata["courseBuildTask"]
    trace = metadata["courseBuildResumeTrace"]
    report = metadata["courseBuildResumeReport"]
    outline = metadata["courseBuildOutline"]

    assert task["status"] == "section_generation_ready"
    assert task["currentStage"] == "section_generation_ready"
    assert task["nextAction"] == "generate_course_sections"
    assert task["requiredInputs"] == ["section_generation"]
    assert task["sourcePacketTransitionReport"]["passed"] is True
    assert task["outlineTransitionReport"]["passed"] is True
    assert task["outlineTransitionReport"]["metrics"]["moduleCount"] == 2
    assert task["outlineTransitionReport"]["metrics"]["sectionCount"] == 4
    assert outline["contractVersion"] == "course-outline-from-source-packet-v1"
    assert len(outline["modules"]) == 2
    assert metadata["courseWrapper"]["contractVersion"] == "course-wrapper-v1"
    assert metadata["activeGenerationPlan"]["contractVersion"] == "active-course-generation-plan-v1"
    assert [row["inputType"] for row in trace] == ["source_packet", "outline"]
    assert [row["transitionStatus"] for row in trace] == ["advanced", "advanced"]
    assert trace[0]["fromStatus"] == "source_gathering"
    assert trace[0]["toStatus"] == "outline_ready"
    assert trace[1]["fromStatus"] == "outline_ready"
    assert trace[1]["toStatus"] == "section_generation_ready"
    assert report["status"] == "section_generation_ready"
    assert report["advancedTransitionCount"] == 2
    assert report["blockedTransitionCount"] == 0
    assert report["latestInputType"] == "outline"

    first_module_plan = run_module_section_plan_workflow(outline["modules"][0])
    assert first_module_plan["status"] == "passed"
    assert first_module_plan["metrics"]["sectionPlanCount"] == 2
    assert first_module_plan["artifacts"]["sectionPlans"][0]["sourceIds"] == ["source-motion"]


def test_course_wrapper_resume_inputs_preserve_explicit_outline() -> None:
    program = run_program_generation_workflow(
        goal="data analyst portfolio pathway",
        level="professional",
        desired_course_count=5,
    )["artifacts"]["program"]
    wrapper = run_course_wrapper_generation_workflow(program)["artifacts"]["wrapperCourses"][0]
    outline = build_outline_from_source_packet(
        prompt=wrapper["courseWrapper"]["generationPrompt"],
        source_packet=_source_packet(),
        desired_module_count=2,
        sections_per_module=2,
    )
    shell = _course_shell_from_wrapper(wrapper)
    shell["metadata"]["courseBuildTask"] = transition_course_build_task_from_source_packet(
        shell["metadata"]["courseBuildTask"],
        source_packet=_source_packet(),
    )

    resumed = apply_course_build_resume_inputs(shell, outline=outline)

    assert resumed["metadata"]["courseBuildTask"]["status"] == "section_generation_ready"
    assert resumed["metadata"]["courseBuildOutline"] == outline
    assert resumed["metadata"]["courseBuildResumeReport"]["latestInputType"] == "outline"


def test_course_wrapper_resume_inputs_block_weak_outline_with_report() -> None:
    program = run_program_generation_workflow(
        goal="data analyst portfolio pathway",
        level="professional",
        desired_course_count=5,
    )["artifacts"]["program"]
    wrapper = run_course_wrapper_generation_workflow(program)["artifacts"]["wrapperCourses"][0]
    shell = _course_shell_from_wrapper(wrapper)
    shell["metadata"]["courseBuildTask"] = transition_course_build_task_from_source_packet(
        shell["metadata"]["courseBuildTask"],
        source_packet=_source_packet(),
    )
    weak_outline = {
        "contractVersion": "course-outline-from-source-packet-v1",
        "modules": [
            {
                "id": "thin-module",
                "title": "",
                "sections": [{"id": "thin-section", "title": "Only a title"}],
            }
        ],
    }

    resumed = apply_course_build_resume_inputs(shell, outline=weak_outline)
    task = resumed["metadata"]["courseBuildTask"]
    report = task["outlineTransitionReport"]
    resume_report = resumed["metadata"]["courseBuildResumeReport"]

    assert task["status"] == "outline_ready"
    assert task["currentStage"] == "outline_ready"
    assert task["nextAction"] == "revise_course_outline"
    assert task["requiredInputs"] == ["course_outline"]
    assert report["passed"] is False
    assert report["status"] == "blocked"
    assert report["metrics"]["moduleCount"] == 1
    assert report["metrics"]["sectionCount"] == 1
    assert "module_title_missing" in report["reasons"]
    assert "section_count_below_policy" in report["reasons"]
    assert "section_objectives_missing" in report["reasons"]
    assert "section_concepts_missing" in report["reasons"]
    assert resume_report["status"] == "blocked"
    assert resume_report["blockedTransitionCount"] == 1
    assert resume_report["latestInputType"] == "outline"
