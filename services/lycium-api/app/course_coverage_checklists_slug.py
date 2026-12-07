from __future__ import annotations
import re
from typing import Any
from app.retrieval import tokenize


COURSE_COVERAGE_CHECKLIST_CONTRACT = "course-coverage-checklist-v1"
COURSE_COVERAGE_ALLOCATION_REPORT_CONTRACT = "course-coverage-allocation-report-v1"
COURSE_COVERAGE_OUTLINE_CONTRACT = "course-outline-from-coverage-checklist-v1"
SOURCE_DOCUMENT_MAP_CONTRACT = "source-document-map-v1"
MAX_REQUIRED_COVERAGE_ITEMS = 20

GENERIC_FILLER_TERMS = {
    "application",
    "approach",
    "beginner",
    "beginners",
    "build",
    "college",
    "concept",
    "concepts",
    "context",
    "course",
    "create",
    "design",
    "essential",
    "essentials",
    "foundational",
    "foundation",
    "foundations",
    "generate",
    "intro",
    "introductory",
    "learner",
    "learners",
    "level",
    "matter",
    "matters",
    "method",
    "methods",
    "orientation",
    "practice",
    "process",
    "student",
    "students",
    "subject",
    "tool",
    "tools",
    "undergrad",
    "undergraduate",
    "vocabulary",
}

NON_COURSE_DOCUMENT_HEADINGS = {
    "abstract",
    "acknowledgements",
    "acknowledgments",
    "author's note",
    "about the book",
    "bibliography",
    "copyright",
    "contents",
    "dedication",
    "glossary",
    "index",
    "learning goals",
    "learning objectives",
    "overview",
    "preface",
    "purpose",
    "references",
    "self-check answers",
    "support our mission",
    "table of contents",
}


def _slug(value: str) -> str:
    clean = re.sub(r"[^a-z0-9]+", "-", value.strip().lower())
    return clean.strip("-") or "coverage-item"


def _unique(values: list[str], *, limit: int | None = None) -> list[str]:
    rows: list[str] = []
    seen: set[str] = set()
    for value in values:
        clean = str(value or "").strip()
        key = clean.lower()
        if not clean or key in seen:
            continue
        rows.append(clean)
        seen.add(key)
        if limit is not None and len(rows) >= limit:
            break
    return rows


def _int(value: Any, default: int = 0) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _section_plan(title: str, must_teach: list[str], objective: str | None = None) -> dict[str, Any]:
    return {
        "title": title,
        "mustTeach": must_teach,
        "learningObjective": objective or f"Explain {title.lower()} and use it in an intro-level problem.",
    }


def _coverage_item(
    item_id: str,
    title: str,
    *,
    description: str,
    must_teach: list[str],
    section_plans: list[dict[str, Any]],
    priority: str = "required",
    target_depth: str = "intro_college",
) -> dict[str, Any]:
    return {
        "id": item_id,
        "title": title,
        "description": description,
        "priority": priority,
        "targetDepth": target_depth,
        "mustTeach": must_teach,
        "sectionPlans": section_plans,
    }


TOPIC_CLAUSE_PATTERN = re.compile(
    r"\b(?:covering|including|includes|include)\b(?P<topics>.+)$",
    flags=re.IGNORECASE,
)
FOCUS_CLAUSE_PATTERN = re.compile(
    r"\b(?:focus(?:ed|es)?\s+on|with\s+a\s+focus\s+on)\b(?P<topics>.+)$",
    flags=re.IGNORECASE,
)
COURSE_TOPIC_CLAUSE_PATTERN = re.compile(
    r"\b(?:course|class)\s+(?:about|on|with)\b(?P<topics>.+)$",
    flags=re.IGNORECASE,
)
LEADING_GOAL_VERB_PATTERN = re.compile(
    r"^(?:understand|explain|apply|analyze|analyse|evaluate|describe|learn|use|identify|interpret|compare|create)\s+",
    flags=re.IGNORECASE,
)
SOURCE_REFERENCE_PATTERN = re.compile(
    r"\b(?:attached|uploaded|provided)\b.*\b(?:pdf|document|file|book|textbook|source|notes?|article|paper|slides?)\b",
    flags=re.IGNORECASE,
)


def _clean_topic_phrase(value: str) -> str:
    clean = re.sub(r"\s+", " ", str(value or "")).strip(" -:;,.")
    clean = re.sub(r"^(?:focus(?:ed|es)?\s+on|with\s+a\s+focus\s+on)\s+", "", clean, flags=re.IGNORECASE)
    clean = LEADING_GOAL_VERB_PATTERN.sub("", clean).strip(" -:;,.")
    clean = re.sub(r"^(?:and|or)\s+", "", clean, flags=re.IGNORECASE).strip(" -:;,.")
    clean = re.sub(
        r"\s+(?:for|to)\s+(?:first[- ]year|college|undergraduate|undergrad|students?|learners?|beginners?)\b.*$",
        "",
        clean,
        flags=re.IGNORECASE,
    ).strip(" -:;,.")
    return clean


def _is_source_reference_phrase(value: str) -> bool:
    return bool(SOURCE_REFERENCE_PATTERN.search(value)) or bool(
        re.fullmatch(
            r"(?:the\s+)?(?:attached|uploaded|provided|source|sources|pdf|document|file|book|textbook|notes?|article|paper|slides?)(?:\s+\d+)?",
            value.strip(),
            flags=re.IGNORECASE,
        )
    )


def _topic_clause_from_prompt(prompt: str) -> str:
    for pattern in (TOPIC_CLAUSE_PATTERN, FOCUS_CLAUSE_PATTERN, COURSE_TOPIC_CLAUSE_PATTERN):
        matches = list(pattern.finditer(prompt))
        for match in reversed(matches):
            topic_clause = str(match.group("topics") or "").strip()
            if topic_clause and not _is_source_reference_phrase(topic_clause):
                return topic_clause
    return ""


def _topic_phrases_from_prompt(prompt: str) -> list[str]:
    topic_clause = _topic_clause_from_prompt(prompt)
    if not topic_clause:
        return []
    topic_clause = re.split(r"\b(?:for|to)\s+(?:first[- ]year|college|undergraduate|undergrad|students?|learners?|beginners?)\b", topic_clause, maxsplit=1, flags=re.IGNORECASE)[0]
    topic_clause = re.split(r"[.?!]\s+", topic_clause, maxsplit=1)[0]
    chunks = [chunk for chunk in re.split(r"\s*(?:,|;)\s*", topic_clause) if chunk.strip()]
    if len(chunks) <= 1:
        chunks = [chunk for chunk in re.split(r"\s+\band\b\s+", topic_clause, flags=re.IGNORECASE) if chunk.strip()]
    return _unique(
        [
            clean
            for chunk in chunks
            if not _is_source_reference_phrase(chunk)
            for clean in [_clean_topic_phrase(chunk)]
            if clean and not _is_source_reference_phrase(clean)
        ],
        limit=MAX_REQUIRED_COVERAGE_ITEMS,
    )


def _phrase_is_specific(phrase: str) -> bool:
    tokens = [token for token in tokenize(phrase) if token not in GENERIC_FILLER_TERMS]
    return len(tokens) >= 2


def _goal_topics(goals: list[str]) -> list[str]:
    return _unique([_clean_topic_phrase(goal) for goal in goals], limit=MAX_REQUIRED_COVERAGE_ITEMS)


def _token_topics(prompt: str, title: str) -> list[str]:
    return _unique(
        [
            token
            for token in tokenize(f"{prompt} {title}")
            if len(token) > 3 and token not in GENERIC_FILLER_TERMS
        ],
        limit=8,
    )


def _topic_title(term: str) -> str:
    return " ".join(word.upper() if word.isupper() else word[:1].upper() + word[1:] for word in term.split())


def _topic_keywords(term: str) -> list[str]:
    tokens = [token for token in tokenize(term) if len(token) > 3 and token not in GENERIC_FILLER_TERMS]
    return _unique([term, *tokens], limit=6)


def _topic_section_plans(term: str) -> list[dict[str, Any]]:
    title = _topic_title(term)
    keywords = _topic_keywords(term)
    return [
        _section_plan(
            f"{title} foundations",
            keywords,
            f"Explain the core meaning, vocabulary, and boundaries of {term}.",
        ),
        _section_plan(
            f"Evidence and relationships for {title}",
            _unique([term, "evidence", "relationships", *keywords], limit=6),
            f"Analyze the evidence, variables, and relationships that make {term} usable.",
        ),
        _section_plan(
            f"Applied {title} analysis",
            _unique([term, "application", "analysis", *keywords], limit=6),
            f"Use {term} to reason through a realistic course-level case.",
        ),
    ]


def _generic_seed_terms(prompt: str, title: str, goals: list[str]) -> tuple[list[str], str]:
    goal_terms = _goal_topics(goals)
    prompt_terms = _topic_phrases_from_prompt(prompt)
    if goal_terms and any(_phrase_is_specific(term) for term in goal_terms):
        return goal_terms, "prompt_goals"
    if prompt_terms:
        return prompt_terms, "prompt_phrases"
    if goal_terms:
        return goal_terms, "prompt_goals"
    token_terms = _token_topics(prompt, title)
    if token_terms:
        return token_terms, "prompt_terms"
    return [title], "prompt_title"


def _coverage_item_id(term: str, used_ids: set[str]) -> str:
    base_id = _slug(term)
    item_id = base_id
    suffix = 2
    while item_id in used_ids:
        item_id = f"{base_id}-{suffix}"
        suffix += 1
    used_ids.add(item_id)
    return item_id


def _generic_items(seed_terms: list[str]) -> list[dict[str, Any]]:
    used_ids: set[str] = set()
    return [
        _coverage_item(
            _coverage_item_id(term, used_ids),
            _topic_title(term),
            description=f"Best-effort coverage item inferred from the course prompt: {term}.",
            must_teach=_topic_keywords(term),
            section_plans=_topic_section_plans(term),
        )
        for term in seed_terms
    ]


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _document_map_entries(document_map: dict[str, Any]) -> list[dict[str, Any]]:
    if document_map.get("contractVersion") != SOURCE_DOCUMENT_MAP_CONTRACT:
        return []
    entries = _items(document_map.get("entries"))
    return sorted(entries, key=lambda entry: _int(entry.get("order")))


def _document_title_is_course_relevant(title: str) -> bool:
    clean = re.sub(r"\s+", " ", str(title or "")).strip(" -:;,.")
    if not clean:
        return False
    lowered = clean.lower()
    if lowered in NON_COURSE_DOCUMENT_HEADINGS:
        return False
    tokens = [token for token in tokenize(clean) if token not in GENERIC_FILLER_TERMS]
    return bool(tokens)
