from __future__ import annotations
from typing import Any
from app.course_generation_scenarios import evaluate_program_generation_scenario
from app.course_generation_scenario_specs import PROGRAM_SCENARIOS
from app.curriculum_benchmarks import compile_curriculum_benchmark_context
from app.program_contract_builder import build_program_contract
from app.program_quality import assess_program_quality
from app.program_validation import validate_program_contract


BENCHMARK_FIRST_PROGRAM_SCENARIOS = (
    "chemistry-foundations-program",
    "data-science-analytics-program",
    "public-health-foundations-program",
    "pre-medical-preparation-program",
)


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _flatten_requirements(requirements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    flattened: list[dict[str, Any]] = []
    for requirement in requirements:
        flattened.append(requirement)
        if requirement.get("type") == "requirement_set":
            flattened.extend(_flatten_requirements(_items(requirement.get("requirements"))))
    return flattened


def _course_requirements(program: dict[str, Any]) -> list[dict[str, Any]]:
    requirements: list[dict[str, Any]] = []
    for group in _items(program.get("requirementGroups")):
        requirements.extend(_flatten_requirements(_items(group.get("requirements"))))
    return [requirement for requirement in requirements if requirement.get("type") == "complete_course"]


def _generated_program_from_scenario(scenario_id: str) -> dict[str, Any]:
    spec = PROGRAM_SCENARIOS[scenario_id]
    source_documents = _items(spec.get("sourceDocuments"))
    benchmark_context = compile_curriculum_benchmark_context(
        prompt=spec["generationGoal"],
        source_urls=[str(document["url"]) for document in source_documents if isinstance(document.get("url"), str)],
        source_documents=source_documents,
    )
    program, course_requirements, synthesis = build_program_contract(
        spec["generationGoal"],
        spec.get("level"),
        int(spec.get("desiredCourseCount") or 12),
        benchmark_context=benchmark_context,
    )
    known_requirements = _course_requirements(program)
    if not course_requirements:
        course_requirements = known_requirements
    course_packets = [
        {
            "courseId": str(requirement.get("courseId") or ""),
            "requirementId": str(requirement.get("id") or ""),
            "title": str(requirement.get("title") or ""),
            "learningPacket": {
                "object_ids": [f"object-{requirement.get('courseId') or requirement.get('id')}"]
            },
        }
        for requirement in known_requirements
    ]
    envelope = {
        "contractVersion": "0.1.0",
        "program": program,
        "generationTrace": {
            "goal": spec["generationGoal"],
            "curriculumBenchmarkContext": benchmark_context,
            "programSynthesis": synthesis,
            "coursePackets": course_packets,
        },
    }
    validation_errors = validate_program_contract(program)
    envelope["contractValidation"] = {"passed": not validation_errors, "errors": validation_errors}
    envelope["qualityReport"] = assess_program_quality(envelope)
    return envelope


def test_benchmark_first_program_generation_scenarios_pass_contract_quality_and_eval() -> None:
    for scenario_id in BENCHMARK_FIRST_PROGRAM_SCENARIOS:
        generated = _generated_program_from_scenario(scenario_id)

        assert generated["contractValidation"]["passed"], scenario_id
        assert generated["qualityReport"]["passed"], scenario_id
        report = evaluate_program_generation_scenario(generated, scenario_id)
        scaffold_plan = generated["generationTrace"]["programSynthesis"]["courseScaffoldPlan"]
        assert report["status"] == "passed", (scenario_id, report["recommendations"])
        assert report["metrics"]["failedCheckCount"] == 0
        assert scaffold_plan["clusterCount"] >= 3
        assert scaffold_plan["courseCount"] >= len(course_requirements := _course_requirements(generated["program"]))
        assert {course["action"] for course in scaffold_plan["courses"]} <= {"create_empty_course", "link_existing_course"}


def test_program_builder_falls_back_to_valid_generic_contract_without_benchmarks() -> None:
    program, course_requirements, synthesis = build_program_contract(
        "creative writing portfolio pathway",
        "undergraduate",
        6,
        benchmark_context={},
    )

    assert validate_program_contract(program) == []
    assert synthesis["mode"] == "goal_token_fallback"
    assert synthesis["fallbackTemplate"] == "writing_rhetoric"
    assert len(course_requirements) >= 6
    assert synthesis["courseScaffoldPlan"]["courseCount"] >= len(course_requirements)


def test_program_builder_fallback_uses_domain_curriculum_for_full_stack() -> None:
    program, course_requirements, synthesis = build_program_contract(
        "Become a full-stack software engineer",
        "professional",
        18,
        benchmark_context={},
    )

    titles = {str(requirement["title"]) for requirement in course_requirements}
    groups = {
        str(group["displayName"]): {str(requirement["title"]) for requirement in group.get("requirements", [])}
        for group in program["requirementGroups"]
    }

    assert validate_program_contract(program) == []
    assert program["title"] == "Full-Stack Software Engineer Pathway"
    assert program["field"] == "Software Engineering"
    assert synthesis["fallbackTemplate"] == "software_engineering"
    assert {"Become", "Full", "Stack", "Software", "Engineer"}.isdisjoint(titles)
    assert {
        "Programming Fundamentals",
        "HTML, CSS, and JavaScript",
        "TypeScript and React",
        "Backend APIs and HTTP",
        "Databases and SQL",
        "Authentication and Application Security",
        "DevOps, Docker, and CI/CD",
        "Full-Stack Portfolio Project",
    }.issubset(titles)
    assert "Databases and SQL" in groups["Backend, Data, and Infrastructure"]
    assert "Performance and Observability" in groups["Backend, Data, and Infrastructure"]
    assert "Full-Stack Portfolio Project" in groups["Professional Evidence and Communication"]
    scaffold_clusters = synthesis["courseScaffoldPlan"]["clusters"]
    backend_cluster = next(cluster for cluster in scaffold_clusters if cluster["title"] == "Backend, Data, and Infrastructure")
    backend_kind = next(kind for kind in backend_cluster["courseKinds"] if kind["title"] == "Backend APIs and HTTP")
    assert synthesis["courseScaffoldPlan"]["programAssemblyReadiness"]["minimumRequired"] == 2
    assert synthesis["courseScaffoldPlan"]["programAssemblyReadiness"]["recommendedMinimum"] == 3
    assert synthesis["courseScaffoldPlan"]["programAssemblyReadiness"]["canGenerate"] is True
    assert backend_cluster["assemblyReadiness"]["minimumRequired"] == 3
    assert backend_cluster["assemblyReadiness"]["recommendedMinimum"] == 4
    assert backend_kind["contractVersion"] == "cluster-course-kind-v1"
    assert backend_kind["description"]
    assert backend_kind["status"] == "empty_course_shell"
    assert backend_kind["sourceStatus"] == "needs_sources"
    assert "courseWrapper" not in backend_kind
    assert "activeGenerationPlan" not in backend_kind


def test_program_builder_fallback_uses_pre_medical_curriculum() -> None:
    program, course_requirements, synthesis = build_program_contract(
        "Prepare for medical school",
        "undergraduate",
        14,
        benchmark_context={},
    )

    titles = {str(requirement["title"]) for requirement in course_requirements}

    assert validate_program_contract(program) == []
    assert program["title"] == "Medical School Preparation Program"
    assert program["field"] == "Pre-Medical Studies"
    assert synthesis["fallbackTemplate"] == "pre_medical"
    assert {"Prepare", "For", "Medical", "School"}.isdisjoint(titles)
    assert {
        "Biology Foundations for Pre-Medical Study",
        "General Chemistry",
        "Organic Chemistry",
        "Physics for Life Sciences",
        "Calculus and Statistics",
        "Psychology and Sociology",
        "MCAT Integrated Review",
        "Medical School Application Portfolio",
    }.issubset(titles)


def test_program_builder_fallback_uses_data_science_curriculum_without_generic_fillers() -> None:
    program, course_requirements, synthesis = build_program_contract(
        "Data science and analytics professional foundations",
        "professional",
        12,
        benchmark_context={},
    )

    titles = {str(requirement["title"]) for requirement in course_requirements}

    assert validate_program_contract(program) == []
    assert program["field"] == "Data Science"
    assert synthesis["fallbackTemplate"] == "data_science"
    assert "Foundations of Data Science And Analytics Professional Foundations" not in titles
    assert {
        "Statistics and Probability",
        "Python for Data Analysis",
        "SQL and Data Modeling",
        "Data Cleaning and Reproducible Workflows",
        "Machine Learning Foundations",
        "Data Engineering Foundations",
        "Capstone Data Product",
    }.issubset(titles)


def test_program_scaffold_plan_links_known_courses_by_title() -> None:
    _program, _course_requirements, synthesis = build_program_contract(
        "biology portfolio pathway",
        "undergraduate",
        6,
        benchmark_context={},
        known_courses=[{"courseId": "local-existing-biology", "title": "Biology"}],
    )
    plan = synthesis["courseScaffoldPlan"]

    assert any(course["action"] == "link_existing_course" for course in plan["courses"])
    linked = next(course for course in plan["courses"] if course["action"] == "link_existing_course")
    assert linked["existingCourseId"] == "local-existing-biology"
    assert linked["courseBuildTask"]["status"] == "linked_existing_course"
    assert linked["courseBuildTask"]["nextAction"] == "review_existing_course_fit"
    assert any(course["action"] == "create_empty_course" for course in plan["courses"])


def test_program_scaffold_plan_adds_prerequisites_to_later_course_shells() -> None:
    _program, course_requirements, synthesis = build_program_contract(
        "pre medical preparation pathway",
        "undergraduate",
        8,
        benchmark_context={},
    )
    plan = synthesis["courseScaffoldPlan"]
    courses = plan["courses"]
    first_course_ids = {
        str(course.get("courseId"))
        for course in courses
        if course.get("clusterId") == courses[0]["clusterId"]
    }
    later_courses = [course for course in courses if course.get("clusterId") != courses[0]["clusterId"]]

    assert len(course_requirements) >= 8
    assert later_courses
    assert any(course.get("prerequisiteCourseIds") for course in later_courses)
    assert set(later_courses[0]["prerequisiteCourseIds"]).issubset(first_course_ids)
    assert all(course["courseBuildTask"]["contractVersion"] == "course-build-task-v1" for course in courses)
    assert any(course["courseBuildTask"]["status"] == "source_gathering" for course in later_courses)
    assert "source_packet" in later_courses[0]["courseBuildTask"]["requiredInputs"]
    assert later_courses[0]["courseBuildTask"]["prerequisiteCourseIds"] == later_courses[0]["prerequisiteCourseIds"]
