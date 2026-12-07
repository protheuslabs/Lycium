from __future__ import annotations
import re
from typing import Any
from app.course_structure import content_blocks, modules, sections, source_ids


LABEL_STOP_TOKENS = {"quiz", "summary", "module", "week", "lesson", "review"}
INLINE_CITATION_PATTERN = re.compile(r"\[(\d+)\]")
SOURCE_BEARING_BLOCK_TYPES = {"text", "video", "iframe", "quiz", "conceptCard", "concept_card", "conceptCards", "concept_cards"}


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _tokens(value: Any) -> set[str]:
    return {
        token
        for token in re.findall(r"[a-z0-9]+", str(value or "").lower())
        if len(token) > 2 and token not in LABEL_STOP_TOKENS
    }


def _source_record_ids(course: dict[str, Any]) -> set[str]:
    records = course.get("sourceRecords")
    if isinstance(records, dict):
        return {str(source_id) for source_id in records if source_id}
    if isinstance(records, list):
        return {str(record.get("id")) for record in records if isinstance(record, dict) and record.get("id")}
    return set()


def _source_ref_ids(value: Any) -> set[str]:
    if not isinstance(value, str):
        return set()
    clean = value.strip()
    if not clean:
        return set()
    return {clean, clean.split("#", 1)[0]}


def _requirement_key(value: Any) -> str:
    return str(value or "").strip()


def _requirement_origin_context(metadata: dict[str, Any]) -> dict[str, dict[str, set[str]]]:
    context: dict[str, dict[str, set[str]]] = {}
    for origin in _items(metadata.get("requirementOrigins")):
        key = _requirement_key(origin.get("requirementId") or origin.get("id"))
        if not key:
            continue
        evidence_refs = origin.get("evidenceRefs")
        context[key] = {
            "tokens": _tokens(origin.get("title")) | _tokens(origin.get("description")) | _tokens(origin.get("requirementId")),
            "sources": {source_id for source_id in evidence_refs if isinstance(source_id, str) and source_id.strip()} if isinstance(evidence_refs, list) else set(),
        }
    return context


def _slot_requirement_key(slot: dict[str, Any]) -> str:
    return _requirement_key(slot.get("requiredConceptId") or slot.get("conceptId") or slot.get("requirementId") or slot.get("id"))


def _slot_sources(slot: dict[str, Any], requirement_context: dict[str, dict[str, set[str]]]) -> set[str]:
    sources: set[str] = set()
    primary = slot.get("primarySourceId")
    sources.update(_source_ref_ids(primary))
    fallback = slot.get("fallbackSourceIds")
    if isinstance(fallback, list):
        for source_id in fallback:
            sources.update(_source_ref_ids(source_id))
    sources.update(source_ids(slot))
    context = requirement_context.get(_slot_requirement_key(slot))
    if context:
        sources.update(context["sources"])
    return sources


def _slot_tokens(slot: dict[str, Any], requirement_context: dict[str, dict[str, set[str]]]) -> set[str]:
    values = [
        slot.get("requiredConceptId"),
        slot.get("conceptId"),
        slot.get("requirementId"),
        slot.get("title"),
        slot.get("name"),
        slot.get("concept"),
    ]
    token_set: set[str] = set()
    for value in values:
        token_set.update(_tokens(value))
    section_ids = slot.get("sectionIds")
    if isinstance(section_ids, list):
        for section_id in section_ids:
            token_set.update(_tokens(section_id))
    context = requirement_context.get(_slot_requirement_key(slot))
    if context:
        token_set.update(context["tokens"])
    return token_set


def _is_verified_source_mapping(row: dict[str, Any]) -> bool:
    return str(row.get("coverageStatus") or row.get("status") or "").lower() != "unverified"


def _source_slots(course: dict[str, Any]) -> list[dict[str, Any]]:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    return [slot for slot in _items(metadata.get("sourceSlots")) if _is_verified_source_mapping(slot)]


def _concept_source_coverage(metadata: dict[str, Any]) -> list[dict[str, Any]]:
    return [row for row in _items(metadata.get("conceptSourceCoverageMap")) if _is_verified_source_mapping(row)]


def _matching_slot_sources(slots: list[dict[str, Any]], requirement_context: dict[str, dict[str, set[str]]], *labels: Any) -> set[str]:
    label_token_sets = [tokens for tokens in (_tokens(label) for label in labels) if tokens]
    if not label_token_sets:
        return set()
    matched: set[str] = set()
    for slot in slots:
        slot_tokens = _slot_tokens(slot, requirement_context)
        if not slot_tokens:
            continue
        if any(label_tokens.issubset(slot_tokens) or slot_tokens.issubset(label_tokens) for label_tokens in label_token_sets):
            matched.update(_slot_sources(slot, requirement_context))
    return matched


def _coverage_sources(row: dict[str, Any]) -> set[str]:
    sources: set[str] = set()
    primary = row.get("primarySourceId")
    sources.update(_source_ref_ids(primary))
    fallback = row.get("fallbackSourceIds")
    if isinstance(fallback, list):
        for source_id in fallback:
            sources.update(_source_ref_ids(source_id))
    evidence_refs = row.get("evidenceRefs")
    if isinstance(evidence_refs, list):
        for source_id in evidence_refs:
            sources.update(_source_ref_ids(source_id))
    sources.update(source_ids(row))
    return sources


def _coverage_tokens(row: dict[str, Any]) -> set[str]:
    token_set: set[str] = set()
    for key in ("conceptId", "requirementOriginId", "title", "name"):
        token_set.update(_tokens(row.get(key)))
    return token_set


def _sorted_sources(sources: set[str]) -> list[str]:
    return sorted(source for source in sources if source)


def _block_label(block: dict[str, Any], block_index: int) -> str:
    for key in ("heading", "title", "name", "type"):
        value = block.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return f"block {block_index}"


def _section_coverage_sources(
    coverage_map: list[dict[str, Any]],
    section: dict[str, Any],
    concepts: list[dict[str, Any]],
) -> set[str]:
    section_id = section.get("id")
    section_key = str(section_id).strip() if isinstance(section_id, str) else ""
    label_values: list[Any] = [section.get("title"), section.get("id")]
    for concept in concepts:
        label_values.append(_concept_name(concept))
        label_values.append(concept.get("sourceSectionId"))
    label_token_sets = [tokens for tokens in (_tokens(value) for value in label_values) if tokens]

    matched: set[str] = set()
    for row in coverage_map:
        row_sources = _coverage_sources(row)
        if not row_sources:
            continue
        row_section_ids = row.get("sectionIds")
        if section_key and isinstance(row_section_ids, list) and section_key in {str(value).strip() for value in row_section_ids}:
            matched.update(row_sources)
            continue
        row_tokens = _coverage_tokens(row)
        if row_tokens and any(label_tokens.issubset(row_tokens) or row_tokens.issubset(label_tokens) for label_tokens in label_token_sets):
            matched.update(row_sources)
    return matched


def _concepts_from_block(block: dict[str, Any]) -> list[dict[str, Any]]:
    concepts: list[dict[str, Any]] = []
    if block.get("type") == "conceptCard":
        concepts.append(block)
    parent_source_ids = source_ids(block)
    for concept in _items(block.get("concepts")):
        concept_sources = source_ids(concept)
        concepts.append(
            {
                **concept,
                "sourceIds": concept_sources or parent_source_ids,
            }
        )
    questions = block.get("questions") or block.get("questionBank") or block.get("question_bank")
    for question in _items(questions):
        for key in ("concept", "conceptId", "topic"):
            value = question.get(key)
            if isinstance(value, str) and value.strip():
                concepts.append({"name": value, "sourceIds": parent_source_ids})
        concept_ids = question.get("conceptIds")
        if isinstance(concept_ids, list):
            concepts.extend({"name": concept_id, "sourceIds": parent_source_ids} for concept_id in concept_ids if isinstance(concept_id, str))
        for concept in _items(question.get("concepts")):
            concept_sources = source_ids(concept)
            concepts.append(
                {
                    **concept,
                    "sourceIds": concept_sources or parent_source_ids,
                }
            )
    return concepts


def _concept_name(concept: dict[str, Any]) -> str:
    for key in ("id", "name", "title", "conceptId"):
        value = concept.get(key)
        if isinstance(value, str) and value.strip():
            return value
    return ""


def _citation_source_ids(section: dict[str, Any]) -> set[str]:
    citations = section.get("citations")
    ids: set[str] = set()
    for citation in _items(citations):
        for key in ("sourceId", "source_id", "id"):
            source_id = citation.get(key)
            if isinstance(source_id, str) and source_id.strip():
                ids.add(source_id)
            elif isinstance(source_id, int):
                ids.add(f"source-{source_id}")
        ids.update(source_ids(citation))
    return ids


def _section_source_ids(section: dict[str, Any]) -> set[str]:
    ids = set(source_ids(section))
    for block in content_blocks(section):
        ids.update(source_ids(block))
    ids.update(_citation_source_ids(section))
    return ids


def _rendered_section_source_count(section: dict[str, Any]) -> int:
    ids = set(source_ids(section))
    for block in content_blocks(section):
        ids.update(source_ids(block))
    return len(ids)
