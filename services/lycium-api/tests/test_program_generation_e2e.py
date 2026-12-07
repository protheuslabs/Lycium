from __future__ import annotations

from typing import Any

from app import db
from app.course_agent_types import CourseAgentResult
from app.jobs import run_agent_course_generation_job
from app.models import Job
from app.program_validation import validate_program_contract

from test_program_generation_e2e_install_source_fetch_mock import (
    _install_source_fetch_mock,
    _flatten_requirements,
    _course_requirements,
    _source_gap_concepts,
    _source_packet_for_shell,
    _questions,
    _generated_course_from_shell,
)





def test_source_index_to_program_generation_creates_quality_gated_course_shell_handoff(client, monkeypatch) -> None:
    biology_url = "https://catalog.example.edu/pre-med/biology-chemistry"
    health_url = "https://catalog.example.edu/pre-med/health-ethics-lab"
    _install_source_fetch_mock(
        monkeypatch,
        {
            biology_url: """
            <html><head><title>Pre-Medical Preparation Curriculum</title></head><body>
            <h1>Pre-Medical Preparation</h1>
            <h2>Course Description</h2>
            <p>
              Pre-medical preparation builds college biology, general chemistry, organic chemistry,
              physics, calculus, statistics, writing, psychology, sociology, and laboratory research foundations.
            </p>
            <h2>Learning Outcomes</h2>
            <ul>
              <li>Apply general biology to cells, genetics, evolution, physiology, and organismal systems.</li>
              <li>Use general chemistry and organic chemistry to reason about reactions, bonding, energetics, and molecules.</li>
              <li>Apply physics, calculus, and statistics to biological and clinical problem solving.</li>
              <li>Explain psychology, sociology, ethics, and health disparities in patient-centered contexts.</li>
            </ul>
            <h2>Prerequisites</h2>
            <p>College algebra, high school biology, and high school chemistry are recommended.</p>
            </body></html>
            """,
            health_url: """
            <html><head><title>Pre-Health Laboratory and Professional Practice</title></head><body>
            <h1>Pre-Health Laboratory and Professional Practice</h1>
            <h2>Course Description</h2>
            <p>
              Students complete laboratory practice, research literacy, clinical communication, technical writing,
              evidence review, teamwork, service learning, and capstone preparation for medical school readiness.
            </p>
            <h2>Learning Outcomes</h2>
            <ul>
              <li>Document lab work with safety, measurement, uncertainty, analysis, and evidence-based conclusions.</li>
              <li>Read biomedical research, identify claims, and evaluate evidence quality.</li>
              <li>Create a capstone portfolio with reflective writing, source-backed explanations, and project evidence.</li>
            </ul>
            <h2>Assessment</h2>
            <p>Assessment includes quizzes, laboratory reports, research summaries, communication tasks, and a capstone portfolio.</p>
            </body></html>
            """,
        },
    )

    for url in (biology_url, health_url):
        ingested = client.post(
            "/v1/sources/ingest",
            json={"url": url, "source_type": "catalog", "license": "cc-by", "is_free": True},
        )
        assert ingested.status_code == 201, ingested.text

    learner = client.post(
        "/v1/learners",
        json={"name": "Program E2E Learner", "goal": "Prepare for medical school", "level": "beginner", "preferences": {}},
    )
    assert learner.status_code == 201, learner.text

    response = client.post(
        "/v1/programs/generate",
        json={
            "goal": "Create a pre-medical preparation program with biology, chemistry, physics, math, psychology, sociology, labs, writing, ethics, and capstone evidence.",
            "learner_id": learner.json()["id"],
            "level": "beginner",
            "free_only": True,
            "source_policy": "free-only",
            "trust_min": 0.1,
            "desired_course_count": 8,
            "source_urls": [biology_url, health_url],
        },
    )

    assert response.status_code == 201, response.text
    snapshot = response.json()
    structure = snapshot["structure"]
    program = structure["program"]
    trace = structure["generationTrace"]
    scaffold = trace["programSynthesis"]["courseScaffoldPlan"]
    quality = structure["qualityReport"]
    timeline = trace["timeline"]
    stage_workflows = trace["stageWorkflows"]
    shell_readiness = scaffold["courseShellReadinessReport"]
    action_plan = scaffold["courseShellActionPlan"]
    source_acquisition = scaffold["sourceAcquisitionPlan"]
    course_requirements = _course_requirements(program)
    scaffold_courses = scaffold["courses"]
    materialized_courses = [course for course in scaffold_courses if course.get("action") == "create_empty_course"]

    assert snapshot["status"] == "ready_for_review"
    assert structure["contractValidation"]["passed"] is True
    assert validate_program_contract(program) == []
    assert quality["passed"] is True
    assert quality["metrics"]["groupCount"] >= 3
    assert quality["metrics"]["courseRequirementCoverageRatio"] >= 0.8
    assert trace["sourceIndexSnapshotDocumentCount"] == 2
    assert trace["curriculumBenchmarkContext"]["curriculumBenchmarks"]
    assert trace["curriculumBenchmarkContext"]["requirementOrigins"]
    assert [stage["stage"] for stage in stage_workflows] == [
        "program_brief",
        "requirement_group_plan",
        "program_generation",
        "cluster_generation",
        "course_wrapper_generation",
    ]
    assert all(stage["status"] == "passed" for stage in stage_workflows)
    assert stage_workflows[0]["artifactKeys"] == ["programBrief"]
    assert stage_workflows[1]["artifactKeys"] == ["programBrief", "requirementGroupPlan"]
    assert stage_workflows[2]["artifactKeys"] == [
        "courseRequirements",
        "program",
        "programBrief",
        "programSynthesis",
        "requirementGroupPlan",
    ]
    assert trace["programSynthesis"]["programBrief"]["contractVersion"] == "program-brief-v1"
    assert trace["programSynthesis"]["programBrief"]["title"] == program["title"]
    assert trace["programSynthesis"]["requirementGroupPlan"]["contractVersion"] == "requirement-group-plan-v1"
    assert trace["programSynthesis"]["requirementGroupPlan"]["groups"]
    assert program["dependencyGraph"]["edges"]
    assert any(group.get("groupKind") == "capstone" for group in program["requirementGroups"])
    assert any(requirement.get("type") == "submit_project" for group in program["requirementGroups"] for requirement in group.get("requirements", []))
    assert scaffold["clusterCount"] >= 3
    assert scaffold["courseCount"] >= len(course_requirements)
    assert materialized_courses
    assert all(course.get("materializedSnapshotId") for course in materialized_courses)
    assert all(course.get("courseBuildTask") for course in scaffold_courses)
    assert shell_readiness["status"] == "needs_sources"
    assert shell_readiness["missingCourseBuildTaskCount"] == 0
    assert action_plan["status"] == "needs_sources"
    assert action_plan["actionCounts"]["attach_source_packet"] == len(materialized_courses)
    assert action_plan["nextActions"][0]["sourceRequest"]["requiredConcepts"]
    assert source_acquisition["status"] == "needs_sources"
    assert source_acquisition["sourceIndexSearchPlan"]["status"] == "ready"
    assert source_acquisition["sourceIndexSearchPlan"]["nextTasks"][0]["intent"] == "find_source_packet_evidence"
    assert timeline["status"] == "passed"
    assert timeline["events"][-1]["payload"]["sourcePacketRequiredCount"] == len(materialized_courses)

    courses = client.get("/v1/courses", params={"limit": 100, "status": "all"})
    assert courses.status_code == 200, courses.text
    generated_shell_ids = {course["materializedSnapshotId"] for course in materialized_courses}
    returned_shells = [row for row in courses.json() if row["id"] in generated_shell_ids]
    assert len(returned_shells) == len(generated_shell_ids)
    assert all(row["status"] == "needs_sources" for row in returned_shells)
    assert all(row["structure"]["metadata"]["sourceGaps"] for row in returned_shells)
    assert all(row["structure"]["metadata"]["generationReadiness"]["status"] == "needs_sources" for row in returned_shells)


def test_program_course_shell_resumes_with_source_packet_into_quality_gated_course(client, monkeypatch) -> None:
    biology_url = "https://catalog.example.edu/pre-med/biology-chemistry"
    health_url = "https://catalog.example.edu/pre-med/health-ethics-lab"
    _install_source_fetch_mock(
        monkeypatch,
        {
            biology_url: """
            <html><body>
            <h1>Pre-Medical Preparation</h1>
            <h2>Learning Outcomes</h2>
            <ul>
              <li>Apply biology, chemistry, physics, statistics, psychology, sociology, and ethics to medical preparation.</li>
              <li>Complete laboratory practice, research literacy, writing, and capstone portfolio evidence.</li>
            </ul>
            </body></html>
            """,
            health_url: """
            <html><body>
            <h1>Pre-Health Professional Practice</h1>
            <h2>Learning Outcomes</h2>
            <ul>
              <li>Use clinical communication, evidence review, and health equity reasoning in patient-centered scenarios.</li>
              <li>Document source-backed projects, laboratory results, and professional reflections.</li>
            </ul>
            </body></html>
            """,
        },
    )
    for url in (biology_url, health_url):
        ingested = client.post(
            "/v1/sources/ingest",
            json={"url": url, "source_type": "catalog", "license": "cc-by", "is_free": True},
        )
        assert ingested.status_code == 201, ingested.text

    learner = client.post(
        "/v1/learners",
        json={"name": "Shell Resume Learner", "goal": "Prepare for medical school", "level": "beginner", "preferences": {}},
    )
    assert learner.status_code == 201, learner.text

    program_response = client.post(
        "/v1/programs/generate",
        json={
            "goal": "Create a pre-medical preparation program with biology, chemistry, physics, math, psychology, sociology, labs, writing, ethics, and capstone evidence.",
            "learner_id": learner.json()["id"],
            "level": "beginner",
            "free_only": True,
            "source_policy": "free-only",
            "trust_min": 0.1,
            "desired_course_count": 8,
            "source_urls": [biology_url, health_url],
        },
    )
    assert program_response.status_code == 201, program_response.text
    scaffold_courses = program_response.json()["structure"]["generationTrace"]["programSynthesis"]["courseScaffoldPlan"]["courses"]
    shell_id = next(course["materializedSnapshotId"] for course in scaffold_courses if course.get("action") == "create_empty_course")
    shell_response = client.get(f"/v1/courses/{shell_id}")
    assert shell_response.status_code == 200, shell_response.text
    shell = shell_response.json()
    source_packet = _source_packet_for_shell(shell)

    monkeypatch.setattr(
        "app.routes.course_source_gap_routes.require_verified_active_agent_profile",
        lambda: {"provider_id": "local-model", "model": "test-model", "agent_api_key": "local"},
    )
    monkeypatch.setattr("app.routes.course_source_gap_routes.run_agent_course_generation_queue", lambda: None)
    resume_response = client.post(
        f"/v1/courses/{shell_id}/source-gaps/resume",
        json={"source_packet": source_packet},
    )
    assert resume_response.status_code == 202, resume_response.text
    queued_job = resume_response.json()
    assert queued_job["status"] == "queued"
    assert queued_job["request"]["resume_course"]["metadata"]["courseBuildTask"]["status"] == "section_generation_ready"
    prior_readiness = queued_job["request"]["resume_course"]["metadata"].get("generationReadiness")
    assert prior_readiness["status"] == "ready"
    prior_trace_readiness = queued_job["request"].get("resume_trace", {}).get("generation_readiness")
    assert prior_trace_readiness["status"] == "ready"
    assert queued_job["request"]["generation_readiness"]["status"] == "ready"
    assert queued_job["request"]["source_packet"]["quality"]["status"] == "usable"

    def fake_generate_course_with_agent_staged(**kwargs: Any) -> CourseAgentResult:
        assert kwargs["resume_course"]["metadata"]["courseBuildTask"]["status"] == "section_generation_ready"
        return CourseAgentResult(
            course=_generated_course_from_shell(kwargs["resume_course"], kwargs["source_packet"]),
            trace={
                "mode": "test-agent",
                "generation_readiness": {
                    "contractVersion": "course-generation-readiness-v1",
                    "status": "ready",
                    "ready": True,
                    "sourceEvidence": {"submittedEvidenceCount": 3, "minimumCourseSources": 3},
                    "conceptCoverage": {
                        "status": "ready",
                        "coverageRatio": kwargs["source_packet"]["quality"]["conceptCoverageRatio"],
                        "uncoveredConcepts": [],
                    },
                    "issues": [],
                },
                "source_corpus_synthesis": {
                    "sourcePacket": {
                        "contractVersion": "source-packet-v1",
                        "quality": kwargs["source_packet"]["quality"],
                    }
                },
                "course_build_task": kwargs["resume_course"]["metadata"]["courseBuildTask"],
            },
        )

    monkeypatch.setattr(
        "app.jobs.require_verified_active_agent_profile",
        lambda: {"provider_id": "local-model", "model": "test-model", "agent_api_key": "local"},
    )
    monkeypatch.setattr("app.jobs.generate_course_with_agent_staged", fake_generate_course_with_agent_staged)
    run_agent_course_generation_job(queued_job["id"])

    with db.SessionLocal() as session:
        job = session.get(Job, queued_job["id"])
        assert job is not None
        assert job.status == "completed", {"error": job.error, "result": job.result}
        assert job.result["accepted"] is True
        assert job.result["quality_report"]["passed"] is True
        generated_snapshot = job.result["course_snapshot"]
        assert generated_snapshot["status"] == "ready_for_review"
        assert generated_snapshot["structure"]["metadata"]["courseHealth"]["status"] in {"healthy", "watch"}
        assert generated_snapshot["structure"]["metadata"]["generationReadiness"]["status"] == "ready"
        assert generated_snapshot["generation_trace"]["quality_report"]["passed"] is True
        assert generated_snapshot["generation_trace"]["generation_readiness"]["status"] == "ready"
        assert generated_snapshot["generation_trace"]["source_corpus_synthesis"]["sourcePacket"]["quality"]["status"] == "usable"
