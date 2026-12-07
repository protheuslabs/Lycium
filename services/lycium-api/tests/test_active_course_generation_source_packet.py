from __future__ import annotations
from app import db
from app.course_generation_stage_workflows import run_module_section_plan_workflow
from app.models import CourseSnapshot


def _source_packet() -> dict:
    return {
        "contract_version": "source-packet-v1",
        "quality": {
            "status": "usable",
            "conceptCoverageRatio": 1,
            "uncoveredConceptCandidates": [],
        },
        "source_documents": [
            {
                "courseSourceId": "packet-source-1",
                "title": "Statistics source",
                "url": "https://example.edu/statistics",
                "text": "Statistics, probability, analytics practice, prerequisite foundations, mastery evidence, and source-backed decisions.",
            },
            {
                "courseSourceId": "packet-source-2",
                "title": "Python source",
                "url": "https://example.edu/python",
                "text": "Python, data cleaning, SQL, reproducible workflows, applied analysis, and review-ready project evidence.",
            },
        ],
    }


def _active_plan(*, with_batches: bool = False) -> dict:
    planned_modules = [
        {
            "moduleIndex": 1,
            "title": "Module 1: Statistics",
            "status": "not_generated",
            "requiredConcepts": ["statistics"],
        },
        {
            "moduleIndex": 2,
            "title": "Module 2: Python",
            "status": "not_generated",
            "requiredConcepts": ["python"],
        },
        {
            "moduleIndex": 3,
            "title": "Module 3: SQL",
            "status": "not_generated",
            "requiredConcepts": ["sql"],
        },
    ]
    batches = [
        {"batchIndex": 1, "moduleIndexes": [1, 2], "status": "not_generated"},
        {"batchIndex": 2, "moduleIndexes": [3], "status": "not_generated"},
    ] if with_batches else []
    return {
        "contractVersion": "active-course-generation-plan-v1",
        "status": "needs_sources",
        "mode": "on_demand_module_batches",
        "batchSizeModules": 2,
        "plannedModules": planned_modules,
        "batches": batches,
    }


def _snapshot(*, with_batches: bool = False) -> CourseSnapshot:
    return CourseSnapshot(
        learner_id=None,
        draft_id=None,
        title="Data Analytics Shell",
        prompt="Create a data analytics course.",
        language="en",
        level="professional",
        source_policy="balanced",
        status="needs_sources",
        version=1,
        structure={
            "title": "Data Analytics Shell",
            "shortDescription": "Course shell for active generation.",
            "metadata": {
                "activeGenerationPlan": _active_plan(with_batches=with_batches),
                "courseBuildTask": {
                    "contractVersion": "course-build-task-v1",
                    "courseId": "data-analytics-shell",
                    "title": "Data Analytics Shell",
                    "status": "source_gathering",
                    "currentStage": "source_gathering",
                    "nextAction": "attach_source_packet",
                    "requiredInputs": ["source_packet", "concept_source_coverage"],
                },
                "courseWrapper": {
                    "contractVersion": "course-wrapper-v1",
                    "courseId": "data-analytics-shell",
                    "status": "wrapper",
                    "requiredConcepts": ["statistics", "python", "sql"],
                },
            },
            "modules": [],
            "sourceRecords": [],
        },
        generation_trace={},
    )


def _course_build_outline() -> dict:
    return {
        "contractVersion": "course-outline-from-source-packet-v1",
        "title": "Data Analytics",
        "shortDescription": "Source-packet outline for a data analytics course.",
        "modules": [
            {
                "id": "outline-m1",
                "title": "Module 1: Statistics",
                "sourceIds": ["packet-source-1"],
                "concept_keywords": ["statistics", "probability"],
                "sections": [
                    {
                        "id": "outline-m1-s1",
                        "title": "Statistics Foundations",
                        "learning_objectives": ["Explain statistics with source-backed reasoning."],
                        "concept_keywords": ["statistics", "probability"],
                        "sourceIds": ["packet-source-1"],
                        "planningSource": "source_packet",
                    },
                    {
                        "id": "outline-m1-s2",
                        "title": "Analytics Practice",
                        "learning_objectives": ["Apply statistical evidence to analytics practice."],
                        "concept_keywords": ["analytics practice", "evidence"],
                        "sourceIds": ["packet-source-1"],
                        "planningSource": "source_packet",
                    },
                ],
            },
            {
                "id": "outline-m2",
                "title": "Module 2: Python",
                "sourceIds": ["packet-source-2"],
                "concept_keywords": ["python", "data cleaning"],
                "sections": [
                    {
                        "id": "outline-m2-s1",
                        "title": "Python Workflows",
                        "learning_objectives": ["Explain data cleaning workflows."],
                        "concept_keywords": ["python", "data cleaning"],
                        "sourceIds": ["packet-source-2"],
                        "planningSource": "source_packet",
                    },
                    {
                        "id": "outline-m2-s2",
                        "title": "Reproducible Analysis",
                        "learning_objectives": ["Apply reproducible workflow checks."],
                        "concept_keywords": ["reproducible workflows", "analysis"],
                        "sourceIds": ["packet-source-2"],
                        "planningSource": "source_packet",
                    },
                ],
            },
            {
                "id": "outline-m3",
                "title": "Module 3: SQL",
                "sourceIds": ["packet-source-2"],
                "concept_keywords": ["sql", "query design"],
                "sections": [
                    {
                        "id": "outline-m3-s1",
                        "title": "SQL Foundations",
                        "learning_objectives": ["Explain SQL query design."],
                        "concept_keywords": ["sql", "query design"],
                        "sourceIds": ["packet-source-2"],
                        "planningSource": "source_packet",
                    },
                    {
                        "id": "outline-m3-s2",
                        "title": "Query Practice",
                        "learning_objectives": ["Apply SQL to validation practice."],
                        "concept_keywords": ["query practice", "data validation"],
                        "sourceIds": ["packet-source-2"],
                        "planningSource": "source_packet",
                    },
                ],
            },
        ],
        "provenance": {"mode": "source_packet", "sourceDocumentCount": 2},
    }


def _outline_snapshot() -> CourseSnapshot:
    return CourseSnapshot(
        learner_id=None,
        draft_id=None,
        title="Data Analytics Shell",
        prompt="Create a data analytics course.",
        language="en",
        level="professional",
        source_policy="balanced",
        status="needs_sources",
        version=1,
        structure={
            "title": "Data Analytics Shell",
            "shortDescription": "Course shell for active generation.",
            "difficultyLevel": "intermediate",
            "category": "computing-information-sciences",
            "department": "data-science",
            "tags": ["data analytics", "statistics", "python"],
            "metadata": {
                "courseBuildOutline": _course_build_outline(),
                "courseBuildTask": {
                    "contractVersion": "course-build-task-v1",
                    "courseId": "data-analytics-shell",
                    "title": "Data Analytics Shell",
                    "status": "section_generation_ready",
                    "currentStage": "section_generation_ready",
                    "nextAction": "generate_course_sections",
                    "requiredInputs": ["section_generation"],
                },
                "scope": {
                    "audience": "early career analysts",
                    "level": "intermediate",
                    "duration": "3 modules",
                    "outcome": "Use statistics, Python, and SQL to explain source-backed analytics decisions.",
                },
                "curriculumBenchmarks": [
                    {
                        "id": "analytics-benchmark",
                        "title": "Analytics skills benchmark",
                        "extractedRequirements": ["Statistics", "Python workflows", "SQL query practice"],
                    }
                ],
                "requirementOrigins": [
                    {
                        "id": "analytics-requirement",
                        "title": "Analytics foundations",
                        "description": "Statistics, Python, SQL, and source-backed mastery evidence.",
                        "evidenceRefs": ["packet-source-1", "packet-source-2"],
                    }
                ],
                "courseParityProfile": {
                    "commonRequiredTopics": ["statistics", "python", "sql"],
                },
            },
            "modules": [],
            "sourceRecords": [],
        },
        generation_trace={},
    )


def _planned_outline_snapshot() -> CourseSnapshot:
    snapshot = _outline_snapshot()
    outline = _course_build_outline()
    planned_modules = [
        run_module_section_plan_workflow(module_outline, module_number=index)["artifacts"]["plannedModule"]
        for index, module_outline in enumerate(outline["modules"], start=1)
    ]
    snapshot.structure = {
        **snapshot.structure,
        "sourceRecords": [
            {
                "id": "packet-source-1",
                "type": "web",
                "title": "Statistics source",
                "url": "https://example.edu/statistics",
            },
            {
                "id": "packet-source-2",
                "type": "web",
                "title": "Python source",
                "url": "https://example.edu/python",
            },
        ],
        "sourceIds": ["packet-source-1", "packet-source-2"],
        "modules": planned_modules,
    }
    return snapshot


def _persist(snapshot: CourseSnapshot) -> CourseSnapshot:
    with db.SessionLocal() as session:
        session.add(snapshot)
        session.commit()
        session.refresh(snapshot)
        return snapshot
