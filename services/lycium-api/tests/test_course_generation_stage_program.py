from __future__ import annotations

from app.course_generation_stage_workflows import (
    CLUSTER_GENERATION_CONTRACT,
    CLUSTER_PLAN_CONTRACT,
    CLUSTER_QUALITY_REPORT_CONTRACT,
    COURSE_WRAPPER_GENERATION_CONTRACT,
    PROGRAM_BRIEF_CONTRACT,
    PROGRAM_GENERATION_CONTRACT,
    STAGE_WORKFLOW_VERSION,
    run_cluster_generation_workflow,
    run_program_brief_workflow,
    run_program_generation_workflow,
)

from stage_workflow_fixtures import (
    _contains_course_materialization_payload,
)


def test_program_brief_workflow_returns_testable_intent_artifact() -> None:
    result = run_program_brief_workflow(
        goal="full-stack software developer",
        level="professional",
        desired_course_count=6,
    )

    assert result["workflowVersion"] == STAGE_WORKFLOW_VERSION
    assert result["contractVersion"] == PROGRAM_BRIEF_CONTRACT
    assert result["stage"] == "program_brief"
    assert result["status"] == "passed"
    assert result["metrics"]["learningOutcomeCount"] >= 4
    assert result["metrics"]["broadRequirementGroupCount"] >= 3
    brief = result["artifacts"]["programBrief"]
    assert brief["contractVersion"] == "program-brief-v1"
    assert brief["title"] == "Full-Stack Software Engineer Pathway"
    assert brief["programType"] == "career_path"
    assert brief["field"] == "Software Engineering"
    assert brief["level"] == "professional"
    assert "source-backed" in brief["description"]
    assert "portfolio" in brief["targetOutcome"].lower()
    assert brief["evidence"]["mode"] == "prompt_inferred"
    assert brief["evidence"]["fallbackTemplate"] == "software_engineering"
    assert brief["broadRequirementGroups"]
    assert all("courseId" not in group for group in brief["broadRequirementGroups"])
    assert all("courseWrapper" not in group for group in brief["broadRequirementGroups"])
    assert all("activeGenerationPlan" not in group for group in brief["broadRequirementGroups"])


def test_program_brief_workflow_uses_benchmark_requirement_signals() -> None:
    benchmark_context = {
        "curriculumBenchmarks": [{"id": "bm-data", "title": "Data analytics curriculum"}],
        "sourceSlots": [{"conceptId": "statistics", "primarySourceId": "source-statistics"}],
        "requirementOrigins": [
            {
                "requirementId": "req-statistics",
                "title": "Statistics and Probability",
                "importance": "required",
                "score": 0.95,
                "evidenceRefs": ["source-statistics"],
            },
            {
                "requirementId": "req-python",
                "title": "Python Data Workflows",
                "importance": "required",
                "score": 0.9,
                "evidenceRefs": ["source-python"],
            },
            {
                "requirementId": "req-portfolio",
                "title": "Analytics Portfolio Project",
                "importance": "recommended",
                "score": 0.8,
                "evidenceRefs": ["source-portfolio"],
            },
        ],
    }

    result = run_program_brief_workflow(
        goal="data analyst portfolio pathway",
        level="professional",
        desired_course_count=5,
        benchmark_context=benchmark_context,
    )

    brief = result["artifacts"]["programBrief"]

    assert result["status"] == "passed"
    assert brief["field"] == "Data Science"
    assert brief["evidence"]["mode"] == "benchmark_informed"
    assert brief["evidence"]["curriculumBenchmarkCount"] == 1
    assert brief["evidence"]["requirementOriginCount"] == 3
    assert brief["evidence"]["sourceSlotCount"] == 1
    assert brief["evidence"]["fallbackTemplate"] is None
    assert any(
        "statistics" in topic.lower() and "probability" in topic.lower()
        for group in brief["broadRequirementGroups"]
        for topic in group["sampleTopics"]
    )


def test_program_brief_workflow_blocks_empty_goal() -> None:
    result = run_program_brief_workflow(goal="   ", level="professional")

    assert result["status"] == "failed"
    assert any(issue["location"] == "goal" for issue in result["issues"])


def test_program_generation_workflow_returns_testable_program_contract() -> None:
    brief_result = run_program_brief_workflow(
        goal="full-stack software developer",
        level="professional",
        desired_course_count=6,
    )
    result = run_program_generation_workflow(
        goal="full-stack software developer",
        level="professional",
        desired_course_count=6,
        program_brief=brief_result["artifacts"]["programBrief"],
    )

    assert result["workflowVersion"] == STAGE_WORKFLOW_VERSION
    assert result["contractVersion"] == PROGRAM_GENERATION_CONTRACT
    assert result["stage"] == "program_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["requirementGroupCount"] >= 3
    assert result["metrics"]["courseRequirementCount"] >= 6
    assert result["artifacts"]["program"]["requirementGroups"]
    assert result["artifacts"]["programBrief"] == brief_result["artifacts"]["programBrief"]
    assert result["artifacts"]["program"]["title"] == result["artifacts"]["programBrief"]["title"]
    assert result["artifacts"]["program"]["targetOutcome"] == result["artifacts"]["programBrief"]["targetOutcome"]
    assert result["artifacts"]["programSynthesis"]["programBrief"] == result["artifacts"]["programBrief"]
    assert result["artifacts"]["programSynthesis"]["courseScaffoldPlan"]["workflowContracts"]["programBrief"] == "program-brief-workflow-v1"
    assert result["artifacts"]["programSynthesis"]["courseScaffoldPlan"]["workflowContracts"]["programGeneration"] == "program-generation-workflow-v1"


def test_cluster_generation_workflow_is_separate_from_program_generation() -> None:
    program = run_program_generation_workflow(
        goal="pre-medical preparation",
        level="undergraduate",
        desired_course_count=8,
    )["artifacts"]["program"]

    result = run_cluster_generation_workflow(program)

    assert result["contractVersion"] == CLUSTER_GENERATION_CONTRACT
    assert result["stage"] == "cluster_generation"
    assert result["status"] == "passed"
    assert result["metrics"]["clusterCount"] == len(program["requirementGroups"])
    assert result["metrics"]["courseRequirementCount"] >= 8
    assert result["metrics"]["clusterCourseKindCount"] >= 8
    assert result["metrics"]["programCandidateClusterCount"] >= 2
    assert result["artifacts"]["assemblyThresholdPolicy"]["thresholds"]["clusterFromCourses"] == {
        "memberType": "course",
        "minimumRequired": 3,
        "recommendedMinimum": 4,
    }
    assert result["artifacts"]["programAssemblyReadiness"]["minimumRequired"] == 2
    assert result["artifacts"]["programAssemblyReadiness"]["recommendedMinimum"] == 3
    assert result["artifacts"]["programAssemblyReadiness"]["canGenerate"] is True
    assert all("courseRequirementCount" in cluster for cluster in result["artifacts"]["clusters"])
    course_clusters = [cluster for cluster in result["artifacts"]["clusters"] if cluster["courseKinds"]]
    assert course_clusters
    assert course_clusters[0]["assemblyReadiness"]["minimumRequired"] == 3
    assert course_clusters[0]["assemblyReadiness"]["recommendedMinimum"] == 4
    first_kind = course_clusters[0]["courseKinds"][0]
    assert first_kind["contractVersion"] == "cluster-course-kind-v1"
    assert first_kind["title"]
    assert first_kind["description"]
    assert "courseWrapper" not in first_kind
    assert "activeGenerationPlan" not in first_kind


def test_cluster_generation_workflow_scores_quality_without_materializing_courses() -> None:
    program = run_program_generation_workflow(
        goal="pre-medical preparation",
        level="undergraduate",
        desired_course_count=8,
    )["artifacts"]["program"]

    result = run_cluster_generation_workflow(program)

    quality = result["artifacts"]["clusterQualityReport"]
    clusters = result["artifacts"]["clusters"]
    course_clusters = [cluster for cluster in clusters if cluster["qualityProfile"]["courseBearing"]]

    assert result["status"] == "passed"
    assert quality["contractVersion"] == CLUSTER_QUALITY_REPORT_CONTRACT
    assert quality["passed"] is True
    assert quality["courseBearingClusterCount"] >= 2
    assert quality["courseKindCount"] >= 8
    assert quality["requiredConceptCount"] >= 8
    assert quality["policy"] == {
        "materializesCourses": False,
        "materializesCourseWrappers": False,
        "courseWrappersCreatedBy": COURSE_WRAPPER_GENERATION_CONTRACT,
    }
    assert course_clusters
    assert any(cluster["dependencyProfile"]["unlocksClusterIds"] for cluster in course_clusters)

    for cluster in clusters:
        assert cluster["contractVersion"] == CLUSTER_PLAN_CONTRACT
        assert cluster["policy"]["materializesCourses"] is False
        assert cluster["policy"]["materializesCourseWrappers"] is False
        assert cluster["dependencyProfile"]["contractVersion"] == "cluster-dependency-profile-v1"
        assert not _contains_course_materialization_payload(cluster)
        if not cluster["qualityProfile"]["courseBearing"]:
            continue
        assert cluster["qualityProfile"]["status"] == "passed"
        assert cluster["qualityProfile"]["titleReady"] is True
        assert cluster["qualityProfile"]["scopeReady"] is True
        assert cluster["qualityProfile"]["learningOutcomeCount"] >= 2
        assert cluster["requiredConcepts"]
        for course_kind in cluster["courseKinds"]:
            assert course_kind["contractVersion"] == "cluster-course-kind-v1"
            assert course_kind["planningRole"] == "abstract_course_kind"
            assert course_kind["sourceStatus"] == "needs_sources"
            assert course_kind["title"]
            assert course_kind["description"]
            assert course_kind["requiredConcepts"]
            assert "courseWrapper" not in course_kind
            assert "activeGenerationPlan" not in course_kind


def test_cluster_generation_workflow_blocks_missing_cluster_titles() -> None:
    result = run_cluster_generation_workflow(
        {
            "requirementGroups": [
                {
                    "id": "group-untitled",
                    "title": "",
                    "displayName": "",
                    "description": "",
                    "purpose": "",
                    "groupKind": "cluster",
                    "clusterType": "core",
                    "learningOutcomes": [],
                    "requirements": [
                        {
                            "id": "req-python",
                            "type": "complete_course",
                            "title": "Python Foundations",
                            "description": "Complete a course covering Python foundations.",
                            "courseId": "python-foundations",
                            "estimatedHours": 20,
                        }
                    ],
                    "completionRule": {"type": "complete_all"},
                }
            ],
            "dependencyGraph": {"edges": []},
        }
    )

    cluster = result["artifacts"]["clusters"][0]

    assert result["status"] == "failed"
    assert result["artifacts"]["clusterQualityReport"]["passed"] is False
    assert cluster["title"] == "Cluster 1"
    assert cluster["qualityProfile"]["status"] == "needs_review"
    assert "missing_cluster_title" in cluster["qualityProfile"]["reviewReasons"]
    assert any(issue["location"] == "clusters[1].title" for issue in result["issues"])
