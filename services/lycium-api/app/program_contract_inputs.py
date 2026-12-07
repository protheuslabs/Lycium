from __future__ import annotations

import re
from typing import Any


IMPORTANCE_RANK = {
    "required": 0,
    "core": 0,
    "common": 0,
    "recommended": 1,
    "support": 1,
    "remedial": 2,
    "optional": 3,
    "enrichment": 3,
}


PROGRAM_BRIEF_CONTRACT_VERSION = "program-brief-v1"


REQUIREMENT_GROUP_PLAN_CONTRACT_VERSION = "requirement-group-plan-v1"


FALLBACK_STOPWORDS = {
    "and",
    "become",
    "build",
    "course",
    "create",
    "for",
    "from",
    "learn",
    "learning",
    "pathway",
    "prepare",
    "program",
    "study",
    "the",
    "with",
}


TITLE_REPLACEMENTS = {
    "Api": "API",
    "Apis": "APIs",
    "Css": "CSS",
    "Ci Cd": "CI/CD",
    "Html": "HTML",
    "Http": "HTTP",
    "Javascript": "JavaScript",
    "Mcat": "MCAT",
    "Sql": "SQL",
    "Typescript": "TypeScript",
    "Ux": "UX",
}


REQUIREMENT_TITLE_PREFIX = re.compile(
    r"^(?:a|an|complete|apply|integrate|interpret|practice|build|prepare|create|use|explain|conduct|analyze|compare|define|solve|model|evaluate|submit)\s+",
    re.IGNORECASE,
)


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "program"


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _normalize_program_level(level: str | None) -> str:
    value = (level or "professional").strip().lower().replace(" ", "_")
    if value in {"elementary", "middle_school", "high_school", "foundational", "foundation", "beginner"}:
        return "foundational"
    if value in {"undergrad", "undergraduate", "college"}:
        return "undergraduate"
    if value in {"post_grad", "postgraduate", "graduate", "masters", "doctoral"}:
        return "graduate"
    return "professional"


def _program_type_for_goal(goal: str) -> str:
    value = goal.lower()
    if any(term in value for term in ("pre-med", "premed", "pre medical", "pre-medical", "medical school")):
        return "career_path"
    if any(term in value for term in ("engineer", "developer", "analyst", "career", "professional")):
        return "career_path"
    if any(term in value for term in ("degree", "major", "college")):
        return "degree_equivalent"
    if any(term in value for term in ("certificate", "certification")):
        return "certificate"
    return "skill_path"


def _program_field_for_goal(goal: str) -> str:
    value = goal.lower()
    if any(term in value for term in ("pre-med", "premed", "pre medical", "pre-medical", "medical school")):
        return "Pre-Medical Studies"
    if any(term in value for term in ("medicine", "clinical", "patient")):
        return "Health Sciences"
    if any(term in value for term in ("chem", "stoichiometry", "molecule", "laboratory")):
        return "Chemistry"
    if any(term in value for term in ("health", "epidemiology", "biostatistics")):
        return "Public Health"
    if any(term in value for term in ("data", "analytics", "statistics", "machine learning")):
        return "Data Science"
    if any(term in value for term in ("software", "full-stack", "programming", "developer")):
        return "Software Engineering"
    if any(term in value for term in ("writing", "rhetoric", "composition", "creative")):
        return "Writing and Rhetoric"
    if any(term in value for term in ("music", "guitar", "piano", "performance", "songwriting")):
        return "Music"
    return "Interdisciplinary Studies"


def _readable_title(value: str) -> str:
    cleaned = re.sub(r"[_\-]+", " ", value or "program").strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.title() if cleaned else "Program"


def _smart_title(value: str) -> str:
    title = _readable_title(value)
    for source, replacement in TITLE_REPLACEMENTS.items():
        title = re.sub(rf"\b{re.escape(source)}\b", replacement, title)
    return title.replace("Full Stack", "Full-Stack")


def _goal_focus_title(goal: str) -> str:
    cleaned = re.sub(r"\s+", " ", goal or "").strip()
    cleaned = re.sub(
        r"^(?:i\s+want\s+to\s+|i\s+need\s+to\s+|i\s+would\s+like\s+to\s+|learn\s+to\s+|learn\s+|become\s+(?:a|an)?\s*|prepare\s+for\s+|create\s+|build\s+|study\s+)",
        "",
        cleaned,
        flags=re.IGNORECASE,
    ).strip()
    if re.search(r"\bmedical school\b", cleaned, re.IGNORECASE):
        return "Medical School Preparation"
    return _smart_title(cleaned or goal or "Program")


def _program_title_for_goal(goal: str) -> str:
    value = goal.lower()
    if any(term in value for term in ("full-stack", "full stack", "software engineer", "software developer")):
        return "Full-Stack Software Engineer Pathway"
    if any(term in value for term in ("pre-med", "premed", "pre medical", "pre-medical", "medical school")):
        return "Medical School Preparation Program"
    focus = _goal_focus_title(goal)
    if focus.lower().endswith(("pathway", "program", "preparation", "foundations")):
        return focus
    return f"{focus} Pathway"


def _origin_title(origin: dict[str, Any], index: int) -> str:
    for key in ("title", "requirementTitle", "topic", "name", "description"):
        value = origin.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip().rstrip(".")
    requirement_id = origin.get("requirementId")
    if isinstance(requirement_id, str) and requirement_id.strip():
        return _readable_title(requirement_id)
    return f"Evidence-backed requirement {index}"


def _canonical_requirement_title(value: str) -> str:
    title = _readable_title(value)
    previous = ""
    while title != previous:
        previous = title
        title = REQUIREMENT_TITLE_PREFIX.sub("", title).strip()
    return title or _readable_title(value)


def _origin_importance(origin: dict[str, Any]) -> str:
    value = str(origin.get("importance") or origin.get("requirementImportance") or origin.get("originType") or "required").lower()
    if "optional" in value or "elective" in value:
        return "optional"
    if "recommend" in value or "support" in value:
        return "recommended"
    if "remedial" in value or "bridge" in value:
        return "remedial"
    return "required"


def _origin_score(origin: dict[str, Any]) -> float:
    for key in ("score", "confidence", "frequency", "coveragePercent"):
        value = origin.get(key)
        if isinstance(value, (int, float)):
            return float(value)
    return 0.0


def _extract_requirement_origins(benchmark_context: dict[str, Any] | None, desired_course_count: int) -> list[dict[str, Any]]:
    if not isinstance(benchmark_context, dict):
        return []
    raw_origins = benchmark_context.get("requirementOrigins")
    if not isinstance(raw_origins, list):
        return []
    origins = [origin for origin in raw_origins if isinstance(origin, dict) and _origin_title(origin, 0)]
    origins.sort(
        key=lambda origin: (
            IMPORTANCE_RANK.get(_origin_importance(origin), 4),
            -_origin_score(origin),
            _origin_title(origin, 0).lower(),
        )
    )
    deduped: dict[str, dict[str, Any]] = {}
    for index, origin in enumerate(origins, start=1):
        canonical_title = _canonical_requirement_title(_origin_title(origin, index))
        key = _slugify(canonical_title)
        if key not in deduped:
            deduped[key] = {**origin, "title": canonical_title}
            continue
        row = deduped[key]
        row_refs = row.setdefault("evidenceRefs", [])
        for evidence_ref in origin.get("evidenceRefs") or []:
            if isinstance(evidence_ref, str) and evidence_ref not in row_refs:
                row_refs.append(evidence_ref)
        row_benchmarks = row.setdefault("benchmarkIds", [])
        for benchmark_id in origin.get("benchmarkIds") or []:
            if isinstance(benchmark_id, str) and benchmark_id not in row_benchmarks:
                row_benchmarks.append(benchmark_id)
        row["frequency"] = max(float(row.get("frequency") or 0), float(origin.get("frequency") or 0))
        row["score"] = max(float(row.get("score") or 0), float(origin.get("score") or 0))
    origins = list(deduped.values())
    minimum = max(8, min(24, desired_course_count))
    return origins[: max(minimum, min(len(origins), desired_course_count))]


def _concepts_from_title(title: str) -> list[str]:
    segments = [
        segment.strip(" -")
        for segment in re.split(r",|/|\band\b|&|:", title)
        if segment.strip(" -")
    ]
    return list(dict.fromkeys(segments or [title]))[:6]
