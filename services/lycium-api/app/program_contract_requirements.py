from __future__ import annotations

import re
from typing import Any
from app.program_contract_inputs import (
    FALLBACK_STOPWORDS,
    _slugify,
    _program_field_for_goal,
    _smart_title,
    _goal_focus_title,
    _origin_title,
    _origin_importance,
    _concepts_from_title,
)


def _fallback_template_terms(goal: str, field: str) -> tuple[str, list[str]]:
    value = goal.lower()
    if field == "Software Engineering" or any(term in value for term in ("full-stack", "full stack", "software engineer", "developer")):
        return (
            "software_engineering",
            [
                "Computing and Command Line Foundations",
                "Git and Collaborative Workflow",
                "Programming Fundamentals",
                "Data Structures and Algorithms",
                "HTML, CSS, and JavaScript",
                "TypeScript and React",
                "Frontend Accessibility and UX",
                "Backend APIs and HTTP",
                "Databases and SQL",
                "Authentication and Application Security",
                "Testing and Quality Engineering",
                "Software Architecture and Design",
                "DevOps, Docker, and CI/CD",
                "Cloud Deployment and Operations",
                "Performance and Observability",
                "Maintenance and Technical Debt",
                "Professional Engineering Practice",
                "Full-Stack Portfolio Project",
            ],
        )
    if field == "Pre-Medical Studies":
        return (
            "pre_medical",
            [
                "Biology Foundations for Pre-Medical Study",
                "General Chemistry",
                "Organic Chemistry",
                "Physics for Life Sciences",
                "Calculus and Statistics",
                "Psychology and Sociology",
                "Biochemistry",
                "Cell and Molecular Biology",
                "Genetics and Physiology",
                "Medical Ethics and Patient Communication",
                "Laboratory Research and Scientific Writing",
                "MCAT Integrated Review",
                "Clinical Exposure and Service Learning",
                "Medical School Application Portfolio",
            ],
        )
    if field == "Data Science":
        return (
            "data_science",
            [
                "Statistics and Probability",
                "Python for Data Analysis",
                "SQL and Data Modeling",
                "Data Cleaning and Reproducible Workflows",
                "Exploratory Visualization and Dashboards",
                "Machine Learning Foundations",
                "Experimentation and Evaluation",
                "Data Ethics and Privacy",
                "Communication for Data Products",
                "Analytics Portfolio Project",
                "Data Engineering Foundations",
                "Capstone Data Product",
            ],
        )
    if field == "Public Health":
        return (
            "public_health",
            [
                "Foundations of Public Health",
                "Epidemiology",
                "Biostatistics",
                "Health Policy and Systems",
                "Community Health Assessment",
                "Environmental Health",
                "Health Equity and Social Determinants",
                "Program Evaluation",
                "Intervention Planning",
                "Stakeholder Communication",
                "Public Health Capstone",
            ],
        )
    if field == "Chemistry":
        return (
            "chemistry",
            [
                "Matter and Measurement",
                "Atomic Structure",
                "Periodic Trends",
                "Stoichiometry",
                "Chemical Reactions",
                "Thermochemistry",
                "Chemical Bonding",
                "Equilibrium",
                "Acids and Bases",
                "Laboratory Safety and Measurement",
                "Chemistry Lab Practice",
                "Chemistry Capstone Portfolio",
            ],
        )
    if field == "Writing and Rhetoric":
        return (
            "writing_rhetoric",
            [
                "Rhetoric, Audience, and Purpose",
                "Academic Research Methods",
                "Thesis, Argument, and Evidence",
                "Source Evaluation and Citation",
                "Revision and Peer Review",
                "Genre, Style, and Voice",
                "Creative Writing Workshop",
                "Publication and Professional Practice",
                "Writing Portfolio Development",
                "Capstone Manuscript",
            ],
        )
    if field == "Music":
        return (
            "music",
            [
                "Instrument Technique Foundations",
                "Music Theory and Ear Training",
                "Rhythm and Sight Reading",
                "Repertoire Study",
                "Improvisation and Composition",
                "Recording and Practice Workflow",
                "Performance Preparation",
                "Ensemble Musicianship",
                "Portfolio Recital",
                "Capstone Performance",
            ],
        )
    return ("generic", [])


def _fallback_course_terms(goal: str, desired_course_count: int, field: str | None = None) -> tuple[list[str], str]:
    focus = _goal_focus_title(goal)
    template_key, template_terms = _fallback_template_terms(goal, field or _program_field_for_goal(goal))
    fallback_terms = [
        f"Foundations of {focus}",
        f"{focus} Core Concepts",
        f"{focus} Tools and Methods",
        f"Applied {focus} Practice",
        f"{focus} Quality and Feedback",
        f"{focus} Communication and Documentation",
        f"{focus} Portfolio Evidence",
        f"{focus} Capstone Preparation",
    ]
    token_terms = [
        _smart_title(term)
        for term in re.split(r"[^a-zA-Z0-9+#/]+", goal.lower())
        if len(term) > 2 and term not in FALLBACK_STOPWORDS
    ]
    extension_terms = [
        f"Advanced {focus} Practice",
        f"{focus} Case Studies",
        f"{focus} Project Studio",
        f"{focus} Review and Remediation",
        f"{focus} Professional Practice",
    ]
    source_terms = [*token_terms, *fallback_terms] if template_key == "generic" else [*template_terms, *fallback_terms, *token_terms]
    terms: list[str] = []
    seen: set[str] = set()
    for term in [*source_terms, *extension_terms]:
        title = term.strip()
        key = _slugify(title)
        if title and key not in seen:
            terms.append(title)
            seen.add(key)
    return terms[: max(4, desired_course_count)], template_key


def _course_requirement_from_origin(goal: str, origin: dict[str, Any], index: int) -> dict[str, Any]:
    title = _origin_title(origin, index)
    importance = _origin_importance(origin)
    slug = _slugify(title)
    evidence_refs = origin.get("evidenceRefs") if isinstance(origin.get("evidenceRefs"), list) else []
    hours = origin.get("estimatedHours") if isinstance(origin.get("estimatedHours"), int) else None
    return {
        "id": f"req-{index:02d}-{slug}",
        "type": "complete_course",
        "title": title,
        "description": f"Complete a source-backed course covering {title} as part of {goal}.",
        "courseId": f"{_slugify(goal)[:40]}-{slug}".strip("-"),
        "required": importance != "optional",
        "importance": importance,
        "estimatedHours": hours or (45 if importance == "required" else 30),
        "origin": {**origin, "title": title, "importance": importance, "evidenceRefs": evidence_refs},
    }


def _fallback_course_requirement(goal: str, title: str, index: int, *, template_key: str) -> dict[str, Any]:
    slug = _slugify(title)
    focus = _goal_focus_title(goal)
    return {
        "id": f"req-{index:02d}-{slug}",
        "type": "complete_course",
        "title": title,
        "description": f"Complete a course that develops {title.lower()} for {focus.lower()}.",
        "courseId": f"{_slugify(goal)[:40]}-{slug}".strip("-"),
        "required": True,
        "importance": "required",
        "estimatedHours": 40,
        "origin": {
            "originType": "generated_gap_fill",
            "fallbackTemplate": template_key,
            "title": title,
            "importance": "required",
            "concepts": _concepts_from_title(title),
            "evidenceRefs": [],
        },
    }
