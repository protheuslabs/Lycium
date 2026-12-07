from __future__ import annotations
from typing import Any
from app.generation_helpers import _stable_id, _title_from_prompt
from app.models import CourseSnapshot, Learner, ProgramSnapshot


PROGRAM_TOPIC_STOPWORDS = {
    "become",
    "build",
    "course",
    "free",
    "from",
    "learn",
    "learning",
    "online",
    "path",
    "program",
    "resources",
    "study",
    "with",
}

PROGRAM_GROUP_RULES = [
    (
        "group-foundations",
        "Foundations",
        "foundation",
        ["foundation", "intro", "basics", "overview", "history", "ethics", "measurement", "matter", "command", "git"],
    ),
    (
        "group-programming",
        "Programming Core",
        "cluster",
        ["programming", "python", "javascript", "typescript", "algorithm", "function", "variable", "control flow", "data structure"],
    ),
    (
        "group-frontend",
        "Frontend Engineering",
        "cluster",
        ["html", "css", "react", "frontend", "browser", "accessibility", "responsive"],
    ),
    (
        "group-backend",
        "Backend Systems",
        "cluster",
        ["backend", "server", "http", "api", "authentication", "authorization", "security"],
    ),
    (
        "group-data",
        "Data and Analysis",
        "cluster",
        ["data", "database", "sql", "postgres", "statistics", "visualization", "analytics", "biostatistics"],
    ),
    (
        "group-modeling",
        "Modeling and Inference",
        "cluster",
        ["model", "modeling", "machine learning", "regression", "classification", "kinetics", "equilibrium", "thermodynamics"],
    ),
    (
        "group-chemistry-core",
        "Chemistry Core",
        "cluster",
        ["atomic", "periodic", "bonding", "stoichiometry", "reaction", "molecular", "acid", "base", "gas", "solution"],
    ),
    (
        "group-health-systems",
        "Health Systems and Policy",
        "cluster",
        ["epidemiology", "population", "policy", "health system", "community", "intervention", "surveillance"],
    ),
    (
        "group-delivery",
        "Delivery and Operations",
        "cluster",
        ["deployment", "docker", "ci/cd", "cloud", "operations", "maintenance", "monitoring"],
    ),
    (
        "group-professional",
        "Professional Practice",
        "cluster",
        ["communication", "review", "team", "professional", "portfolio", "documentation", "law", "equity"],
    ),
    (
        "group-lab-practice",
        "Lab and Applied Practice",
        "lab",
        ["lab", "laboratory", "simulation", "experiment", "field", "practice", "project"],
    ),
]


def ask_instructor(
    course: CourseSnapshot,
    *,
    section_id: str,
    question: str,
    response_mode: str,
) -> dict[str, Any]:
    modules = course.structure.get("modules", [])
    section: dict[str, Any] | None = None
    for module in modules:
        for row in module.get("sections", []):
            if row.get("id") == section_id:
                section = row
                break
        if section is not None:
            break

    if section is None:
        raise ValueError(f"section_id '{section_id}' not found")

    text_blocks = [block.get("value", "") for block in section.get("content", []) if block.get("type") == "text"]
    context = " ".join(text_blocks).strip()
    context_excerpt = context[:500] if context else "No section context was available."

    if response_mode == "concise":
        answer = (
            f"{section['title']}: {context_excerpt[:220]} "
            f"Focus answer to your question ({question}): review the core concept and its quiz checkpoint."
        )
    elif response_mode == "deep":
        answer = (
            f"{section['title']} detailed walkthrough: {context_excerpt} "
            f"To answer '{question}', connect the definition, why it matters, and how to apply it in practice. "
            "Use the cited sources for verification and compare at least two perspectives."
        )
    else:
        answer = (
            f"Example for '{question}': take the concept in '{section['title']}', "
            "build a tiny scenario where you apply it, verify with the section quiz, "
            "then extend the scenario one level harder."
        )

    return {
        "section_id": section_id,
        "answer": answer.strip(),
        "citations": section.get("citations", []),
        "mode": response_mode,
    }


def _program_level(level: str | None) -> str:
    if level == "advanced":
        return "professional"
    if level == "intermediate":
        return "undergraduate"
    return "foundational"


def _course_requirement(goal: str, term: str, index: int, *, title_prefix: str = "") -> dict[str, Any]:
    course_id = _stable_id("course", goal, term, str(index))
    title = f"{title_prefix}{term.title()}".strip()
    return {
        "id": _stable_id("req", course_id),
        "type": "complete_course",
        "title": f"{title} Course",
        "courseId": course_id,
        "estimatedHours": 30,
    }


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _origin_title(origin: dict[str, Any]) -> str:
    for key in ("title", "name", "requirementId", "id"):
        value = origin.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return "Required topic"


def _origin_sort_key(origin: dict[str, Any]) -> tuple[int, float, float, str]:
    importance = str(origin.get("importance") or "")
    importance_rank = {"required": 0, "recommended": 1, "optional": 2}.get(importance, 3)
    score = origin.get("score")
    frequency = origin.get("frequency")
    return (
        importance_rank,
        -float(score if isinstance(score, int | float) else 0),
        -float(frequency if isinstance(frequency, int | float) else 0),
        _origin_title(origin).lower(),
    )


def _benchmark_requirements(goal: str, benchmark_context: dict[str, Any] | None, desired_course_count: int) -> list[dict[str, Any]]:
    if not isinstance(benchmark_context, dict):
        return []

    origins = sorted(_items(benchmark_context.get("requirementOrigins")), key=_origin_sort_key)
    if not origins:
        return []

    max_requirements = max(desired_course_count, min(24, len(origins)))
    requirements: list[dict[str, Any]] = []
    used_titles: set[str] = set()

    for index, origin in enumerate(origins, start=1):
        title = _origin_title(origin)
        title_key = title.lower()
        if title_key in used_titles:
            continue
        used_titles.add(title_key)
        course_id = _stable_id("course", goal, title, str(index))
        requirements.append(
            {
                "id": _stable_id("req", course_id),
                "type": "complete_course",
                "title": f"{title} Course",
                "courseId": course_id,
                "estimatedHours": 30,
                "required": str(origin.get("importance") or "required") != "optional",
                "importance": str(origin.get("importance") or "required"),
                "origin": origin,
            }
        )
        if len(requirements) >= max_requirements:
            break

    return requirements


def _program_field(goal: str, requirements: list[dict[str, Any]]) -> str:
    blob = " ".join([goal, *(str(requirement.get("title") or "") for requirement in requirements)]).lower()
    if any(term in blob for term in ("software", "full stack", "frontend", "backend", "api", "react")):
        return "Software Engineering"
    if any(term in blob for term in ("data science", "statistics", "analytics", "visualization", "modeling")):
        return "Data Science"
    if any(term in blob for term in ("chemistry", "chemical", "stoichiometry", "atomic", "bonding")):
        return "Chemistry"
    if any(term in blob for term in ("public health", "epidemiology", "population health", "health policy")):
        return "Public Health"
    return "Interdisciplinary Learning"


def _program_type(goal: str, field: str) -> str:
    blob = f"{goal} {field}".lower()
    if any(term in blob for term in ("engineer", "developer", "career", "professional")):
        return "career_path"
    if any(term in blob for term in ("degree", "college", "chemistry", "public health")):
        return "degree_equivalent"
    return "certificate"


def _group_key_for_requirement(requirement: dict[str, Any]) -> str:
    title = str(requirement.get("title") or "").lower()
    for group_id, _display_name, _kind, keywords in PROGRAM_GROUP_RULES:
        if any(keyword in title for keyword in keywords):
            return group_id
    return "group-core"
