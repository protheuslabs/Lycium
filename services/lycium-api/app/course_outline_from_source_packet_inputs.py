from __future__ import annotations

import re
from collections import Counter
from typing import Any


SOURCE_PACKET_OUTLINE_CONTRACT_VERSION = "course-outline-from-source-packet-v1"


COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT = "course-module-outline-quality-report-v1"


TOKEN_RE = re.compile(r"[a-z][a-z0-9+#.-]{2,}")


STOPWORDS = {
    "about",
    "after",
    "also",
    "and",
    "answer",
    "answers",
    "appendix",
    "are",
    "attached",
    "before",
    "catalog",
    "chapter",
    "check",
    "course",
    "courses",
    "concept",
    "concepts",
    "content",
    "contents",
    "covers",
    "covering",
    "create",
    "document",
    "documents",
    "edu",
    "example",
    "exercise",
    "exercises",
    "fallacies",
    "file",
    "files",
    "focus",
    "focused",
    "from",
    "into",
    "learn",
    "learning",
    "lesson",
    "module",
    "modules",
    "open",
    "outline",
    "pitfall",
    "pitfalls",
    "preface",
    "practice",
    "program",
    "provided",
    "purpose",
    "section",
    "sections",
    "self",
    "self-check",
    "source",
    "sources",
    "uploaded",
    "student",
    "students",
    "study",
    "summary",
    "table",
    "that",
    "the",
    "this",
    "through",
    "toc",
    "topic",
    "topics",
    "unit",
    "units",
    "using",
    "with",
    "pdf",
}


GENERIC_BOOK_PHRASES = {
    "contents",
    "self-check",
    "self check",
    "self check answers",
    "table contents",
    "table of contents",
}


SOURCE_DOCUMENT_MAP_CONTRACT_VERSION = "source-document-map-v1"


BROAD_MODULE_TITLE_TERMS = {
    "architecture",
    "challenge",
    "challenges",
    "data",
    "deployment",
    "engineering",
    "evaluation",
    "framework",
    "infrastructure",
    "introduction",
    "machine",
    "model",
    "models",
    "monitoring",
    "practice",
    "system",
    "systems",
    "training",
}


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _text(value: Any) -> str:
    if isinstance(value, list):
        return " ".join(_text(item) for item in value)
    if isinstance(value, dict):
        return " ".join(_text(item) for item in value.values())
    return str(value or "")


def _tokens(value: Any) -> list[str]:
    return [
        token
        for token in TOKEN_RE.findall(_text(value).lower())
        if token not in STOPWORDS and len(token) >= 3
    ]


def _concept_phrase_candidates(value: Any, limit: int) -> list[str]:
    text = _text(value).lower()
    counter: Counter[str] = Counter()
    fragments = re.split(r"[\n.;:()]+", text)
    for fragment in fragments:
        for phrase in re.split(r",|\band\b|\bor\b|\bare\b|\bis\b|\binclude(?:s)?\b|\bcover(?:s)?\b", fragment):
            tokens = _tokens(phrase)
            if not tokens or len(tokens) > 4:
                continue
            if len(tokens) == 1 and len(tokens[0]) < 5:
                continue
            if " ".join(tokens) in GENERIC_BOOK_PHRASES:
                continue
            counter[" ".join(tokens)] += 3

    tokens = _tokens(text)
    for size in (3, 2):
        for index in range(0, max(0, len(tokens) - size + 1)):
            phrase_tokens = tokens[index : index + size]
            if len(set(phrase_tokens)) != len(phrase_tokens):
                continue
            counter[" ".join(phrase_tokens)] += 1
    for token in tokens:
        if len(token) >= 7:
            counter[token] += 1

    phrases: list[str] = []
    for phrase, _count in counter.most_common(max(limit * 3, limit)):
        if any(phrase in existing or existing in phrase for existing in phrases):
            continue
        phrases.append(phrase)
        if len(phrases) >= limit:
            break
    return phrases


def _source_documents(source_packet: dict[str, Any] | None) -> list[dict[str, Any]]:
    if not isinstance(source_packet, dict):
        return []
    documents = _items(source_packet.get("source_documents") or source_packet.get("sourceDocuments"))
    if documents:
        return documents
    sources = _items(source_packet.get("sources"))
    return [
        {
            "title": source.get("title") or source.get("source_title") or source.get("sourceTitle"),
            "url": source.get("url") or source.get("canonical_url") or source.get("canonicalUrl"),
            "text": source.get("text") or source.get("summary") or source.get("description"),
        }
        for source in sources
    ]


def _source_packet_contract(source_packet: dict[str, Any] | None) -> str:
    if not isinstance(source_packet, dict):
        return ""
    return str(source_packet.get("contract_version") or source_packet.get("contractVersion") or "")


def _source_packet_quality(source_packet: dict[str, Any] | None) -> dict[str, Any]:
    packet = source_packet if isinstance(source_packet, dict) else {}
    quality = packet.get("quality") if isinstance(packet.get("quality"), dict) else {}
    if quality:
        return quality
    synthesis = packet.get("synthesis") if isinstance(packet.get("synthesis"), dict) else {}
    synthesis_packet = synthesis.get("sourcePacket") if isinstance(synthesis.get("sourcePacket"), dict) else {}
    quality = synthesis_packet.get("quality") if isinstance(synthesis_packet.get("quality"), dict) else {}
    if quality:
        return quality
    nested_packet = packet.get("sourcePacket") if isinstance(packet.get("sourcePacket"), dict) else {}
    return nested_packet.get("quality") if isinstance(nested_packet.get("quality"), dict) else {}


def _course_source_id(document: dict[str, Any], index: int) -> str:
    explicit = str(document.get("courseSourceId") or document.get("inputSourceId") or "").strip()
    if explicit:
        return explicit
    return f"input-source-{index}"


def _source_inventory(source_packet: dict[str, Any] | None) -> list[dict[str, Any]]:
    return [
        {
            "sourceId": _course_source_id(document, index),
            "sourceRef": str(document.get("sourceId") or ""),
            "snapshotRef": str(document.get("snapshotId") or ""),
            "url": str(document.get("url") or ""),
            "tokens": set(_tokens(_document_text(document))),
        }
        for index, document in enumerate(_source_documents(source_packet), start=1)
    ]


def _document_maps(source_documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        document_map
        for document in source_documents
        for document_map in [document.get("documentMap")]
        if isinstance(document_map, dict)
        and document_map.get("contractVersion") == SOURCE_DOCUMENT_MAP_CONTRACT_VERSION
        and isinstance(document_map.get("entries"), list)
        and document_map.get("entries")
    ]


def _has_planning_ready_document_map(source_documents: list[dict[str, Any]]) -> bool:
    for document_map in _document_maps(source_documents):
        quality = document_map.get("quality") if isinstance(document_map.get("quality"), dict) else {}
        if quality.get("coursePlanningReady") is True:
            return True
        if len(_items(document_map.get("entries"))) >= 6:
            return True
    return False


def _uses_source_document_map(checklist: dict[str, Any] | None) -> bool:
    if not isinstance(checklist, dict):
        return False
    source_structure = checklist.get("sourceStructure") if isinstance(checklist.get("sourceStructure"), dict) else {}
    return checklist.get("source") == "source_document_map" or source_structure.get("contractVersion") == SOURCE_DOCUMENT_MAP_CONTRACT_VERSION


def _module_title_is_broad(title: str) -> bool:
    clean = re.sub(r"^\s*(?:module|week)\s+\d+\s*:\s*", "", str(title or ""), flags=re.IGNORECASE).strip()
    tokens = _tokens(clean)
    return len(tokens) == 1 and tokens[0] in BROAD_MODULE_TITLE_TERMS


def _module_has_specific_handoff(module: dict[str, Any]) -> bool:
    section_hints = _items(module.get("sectionPlanHints")) or _items(module.get("sectionPlans"))
    lesson_titles = [
        str(title).strip()
        for title in module.get("lessonTitles", [])
        if str(title).strip()
    ] if isinstance(module.get("lessonTitles"), list) else []
    coverage_must_teach = [
        str(item).strip()
        for item in module.get("coverageMustTeach", [])
        if str(item).strip()
    ] if isinstance(module.get("coverageMustTeach"), list) else []
    assigned_coverage = [
        str(item).strip()
        for item in module.get("assignedCoverageItemIds", [])
        if str(item).strip()
    ] if isinstance(module.get("assignedCoverageItemIds"), list) else []
    concrete_terms = set(
        _tokens(
            {
                "sectionHints": section_hints,
                "lessonTitles": lesson_titles,
                "coverageMustTeach": coverage_must_teach,
            }
        )
    ) - BROAD_MODULE_TITLE_TERMS
    return bool(assigned_coverage) and (bool(section_hints) or len(concrete_terms) >= 2)


def _source_ids_for_term(term: str, source_inventory: list[dict[str, Any]]) -> list[str]:
    term_tokens = set(_tokens(term))
    matched = [
        str(source["sourceId"])
        for source in source_inventory
        if term_tokens and term_tokens.intersection(source.get("tokens", set()))
    ]
    if matched:
        return list(dict.fromkeys(matched))
    return [str(source["sourceId"]) for source in source_inventory] or []


def _document_text(document: dict[str, Any]) -> str:
    return " ".join(
        [
            _text(document.get("title")),
            _text(document.get("url")),
            _text(document.get("text") or document.get("rawText") or document.get("content") or document.get("extracted_text")),
        ]
    )


def _section_outlines(module: dict[str, Any]) -> list[dict[str, Any]]:
    return _items(module.get("sections"))


def _outline_source_ids(value: dict[str, Any]) -> list[str]:
    return [
        str(source_id).strip()
        for source_id in value.get("sourceIds", [])
        if str(source_id).strip()
    ] if isinstance(value.get("sourceIds"), list) else []


def _outline_objectives(value: dict[str, Any]) -> list[str]:
    return [
        str(objective).strip()
        for objective in value.get("learning_objectives") or value.get("learningObjectives") or []
        if str(objective).strip()
    ] if isinstance(value.get("learning_objectives") or value.get("learningObjectives"), list) else []


def _outline_concepts(value: dict[str, Any]) -> list[str]:
    return [
        str(concept).strip()
        for concept in value.get("concept_keywords") or value.get("conceptKeywords") or value.get("concepts") or []
        if str(concept).strip()
    ] if isinstance(value.get("concept_keywords") or value.get("conceptKeywords") or value.get("concepts"), list) else []


def _has_materialized_outline_content(value: Any) -> bool:
    if isinstance(value, dict):
        if any(key in value for key in ("content", "blocks", "lessonText", "body", "markdown", "html")):
            return True
        return any(_has_materialized_outline_content(child) for child in value.values())
    if isinstance(value, list):
        return any(_has_materialized_outline_content(item) for item in value)
    return False


def _dedupe_count(values: list[str]) -> int:
    seen: set[str] = set()
    duplicate_count = 0
    for value in values:
        key = value.strip().lower()
        if not key:
            continue
        if key in seen:
            duplicate_count += 1
        seen.add(key)
    return duplicate_count
