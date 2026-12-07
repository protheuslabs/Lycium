from __future__ import annotations

import re
from typing import Any

from app.course_structure import content_blocks, modules, sections, source_ids

from app.course_source_integrity_items import (
    LABEL_STOP_TOKENS,
    INLINE_CITATION_PATTERN,
    SOURCE_BEARING_BLOCK_TYPES,
    _items,
    _tokens,
    _source_record_ids,
    _source_ref_ids,
    _requirement_key,
    _requirement_origin_context,
    _slot_requirement_key,
    _slot_sources,
    _slot_tokens,
    _is_verified_source_mapping,
    _source_slots,
    _concept_source_coverage,
    _matching_slot_sources,
    _coverage_sources,
    _coverage_tokens,
    _sorted_sources,
    _block_label,
    _section_coverage_sources,
    _concepts_from_block,
    _concept_name,
    _citation_source_ids,
    _section_source_ids,
    _rendered_section_source_count,
)




def _inline_citation_indexes(section: dict[str, Any]) -> list[int]:
    indexes: list[int] = []
    for block in content_blocks(section):
        if block.get("type") != "text":
            continue
        for key in ("heading", "value", "text"):
            value = block.get(key)
            if not isinstance(value, str):
                continue
            indexes.extend(int(match.group(1)) for match in INLINE_CITATION_PATTERN.finditer(value))
    return indexes


def _section_location(module_index: int, section_index: int) -> str:
    return f"modules[{module_index}].sections[{section_index}]"


def _is_needs_sources_course(course: dict[str, Any]) -> bool:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    readiness = metadata.get("generationReadiness") if isinstance(metadata.get("generationReadiness"), dict) else {}
    statuses = {
        str(course.get("status") or "").strip(),
        str(metadata.get("status") or "").strip(),
        str(readiness.get("status") or "").strip(),
    }
    return "needs_sources" in statuses


def assess_course_source_integrity(course: dict[str, Any]) -> dict[str, Any]:
    slots = _source_slots(course)
    course_sources = set(source_ids(course)) or _source_record_ids(course)
    course_source_by_number = {index: source_id for index, source_id in enumerate(source_ids(course) or sorted(_source_record_ids(course)), start=1)}
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    coverage_map = _concept_source_coverage(metadata)
    requirement_context = _requirement_origin_context(metadata)
    raw_policy = metadata.get("sourceCoveragePolicy")
    policy = raw_policy if isinstance(raw_policy, dict) else {}
    needs_sources = _is_needs_sources_course(course)
    min_concept_coverage = float((policy or {}).get("minimumRequiredConceptCoveragePercent") or 70)
    require_direct_concept_coverage = policy.get("requireDirectConceptSourceMappings") is True
    warn_on_inherited_concept_coverage = policy.get("warnOnInheritedConceptSourceCoverage") is True
    require_direct_block_coverage = policy.get("requireDirectBlockSourceMappings") is True
    warn_on_inherited_block_coverage = policy.get("warnOnInheritedBlockSourceCoverage") is True
    issues: list[dict[str, str]] = []
    section_allowed: dict[str, set[str]] = {}
    concept_count = 0
    covered_concept_count = 0
    directly_covered_concept_count = 0
    section_count = 0
    blanket_section_count = 0
    citation_issue_count = 0
    unmapped_citation_count = 0
    inline_citation_issue_count = 0
    concept_coverage_rows: list[dict[str, Any]] = []
    block_coverage_rows: list[dict[str, Any]] = []
    source_bearing_block_count = 0
    directly_sourced_block_count = 0

    for module_index, module in enumerate(modules(course), start=1):
        module_sources = set(source_ids(module))
        for section_index, section in enumerate(sections(module), start=1):
            section_count += 1
            location = _section_location(module_index, section_index)
            concepts = [concept for block in content_blocks(section) for concept in _concepts_from_block(block)]
            course_metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
            if course_metadata.get("contentComposition") == "independent-artifacts-v1":
                section_metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
                outline = section_metadata.get("generationOutline") if isinstance(section_metadata.get("generationOutline"), dict) else {}
                planned_keywords = outline.get("plannedConceptKeywords") if isinstance(outline.get("plannedConceptKeywords"), list) else []
                planned_sources = set(outline.get("plannedSourceIds", [])) if isinstance(outline.get("plannedSourceIds"), list) else set()
                section_evidence = set(source_ids(section)) & planned_sources
                concepts.extend(
                    {"name": str(keyword), "sourceIds": sorted(section_evidence)}
                    for keyword in planned_keywords
                    if isinstance(keyword, str) and keyword.strip()
                )
            label_sources = _matching_slot_sources(slots, requirement_context, section.get("title"), section.get("id"))
            inherited_sources: set[str] = set()
            for concept in concepts:
                origin_section_id = concept.get("sourceSectionId")
                if isinstance(origin_section_id, str):
                    inherited_sources.update(section_allowed.get(origin_section_id, set()))
            direct_concept_sources = set().union(
                *(_matching_slot_sources(slots, requirement_context, _concept_name(concept), concept.get("sourceSectionId")) for concept in concepts)
            ) if concepts else set()
            coverage_sources = _section_coverage_sources(coverage_map, section, concepts)
            allowed = label_sources | inherited_sources | direct_concept_sources | coverage_sources
            if course_metadata.get("contentComposition") == "independent-artifacts-v1":
                # In artifact-first courses the wrapper's sourceIds are citation metadata for
                # the referenced Slideshow/Assessment, not rendered text blocks. Treat those
                # explicit section references as the direct source mapping.
                allowed.update(source_ids(section))
            if not slots and not coverage_map and not allowed:
                allowed = set(source_ids(section)) or module_sources
            section_id = section.get("id")
            if isinstance(section_id, str):
                section_allowed[section_id] = allowed

            used = _section_source_ids(section)
            citation_ids = _citation_source_ids(section)
            inline_citation_indexes = _inline_citation_indexes(section)
            invalid_inline_citations = [
                index
                for index in inline_citation_indexes
                if index not in course_source_by_number or course_source_by_number[index] not in used
            ]
            if invalid_inline_citations:
                inline_citation_issue_count += len(invalid_inline_citations)
                citation_issue_count += len(invalid_inline_citations)
                issues.append({
                    "severity": "error",
                    "message": (
                        "Inline citation markers are outside the course-wide source index or missing local sourceId support: "
                        f"{', '.join(f'[{index}]' for index in invalid_inline_citations[:6])}."
                    ),
                    "location": location,
                })
            unmapped_citations: set[str] = set()
            if citation_ids and (slots or coverage_map):
                unmapped_citations = citation_ids - allowed
                if unmapped_citations:
                    citation_issue_count += len(unmapped_citations)
                    unmapped_citation_count += len(unmapped_citations)
                    issues.append({
                        "severity": "error",
                        "message": f"Section citations are not mapped to concepts in this section: {', '.join(sorted(unmapped_citations)[:6])}.",
                        "location": location,
                    })

            if course_sources and used == course_sources and len(course_sources) >= 4:
                blanket_section_count += 1
                issues.append({
                    "severity": "error",
                    "message": "Section appears to cite every course source instead of sources mapped to its concepts.",
                    "location": location,
                })
            if allowed:
                extra = sorted((used - allowed) - unmapped_citations)
                if extra:
                    citation_issue_count += len(extra)
                    issues.append({
                        "severity": "error",
                        "message": f"Section references sources not mapped to its concepts: {', '.join(extra[:6])}.",
                        "location": location,
                    })
            elif used and (slots or coverage_map) and not unmapped_citations:
                citation_issue_count += len(used)
                issues.append({
                    "severity": "error",
                    "message": "Section has source references but no matching concept source slot.",
                    "location": location,
                })

            for concept in concepts:
                concept_count += 1
                concept_name = _concept_name(concept)
                direct_concept_sources = (
                    set(source_ids(concept))
                    | _matching_slot_sources(slots, requirement_context, concept_name, concept.get("sourceSectionId"))
                    | _section_coverage_sources(coverage_map, section, [concept])
                )
                concept_sources = (
                    direct_concept_sources
                    | _matching_slot_sources(slots, requirement_context, concept_name, concept.get("sourceSectionId"))
                    | inherited_sources
                    | label_sources
                    | coverage_sources
                )
                if not slots and not coverage_map:
                    concept_sources.update(source_ids(section))
                if direct_concept_sources:
                    directly_covered_concept_count += 1
                if concept_sources:
                    covered_concept_count += 1
                elif slots:
                    issues.append({
                        "severity": "error",
                        "message": f"Concept has no accepted source mapping: {concept_name or 'unnamed concept'}.",
                        "location": location,
                    })
                concept_coverage_rows.append({
                    "concept": concept_name or "unnamed concept",
                    "location": location,
                    "sectionId": section.get("id"),
                    "sourceSectionId": concept.get("sourceSectionId"),
                    "status": "direct" if direct_concept_sources else "inherited" if concept_sources else "missing",
                    "sourceIds": _sorted_sources(concept_sources),
                    "directSourceIds": _sorted_sources(direct_concept_sources),
                    "inheritedSourceIds": _sorted_sources(concept_sources - direct_concept_sources),
                })
            for block_index, block in enumerate(content_blocks(section), start=1):
                if block.get("type") not in SOURCE_BEARING_BLOCK_TYPES:
                    continue
                source_bearing_block_count += 1
                direct_block_sources = set(source_ids(block))
                inherited_block_sources = (set(source_ids(section)) | module_sources) - direct_block_sources
                block_sources = direct_block_sources | inherited_block_sources
                if direct_block_sources:
                    directly_sourced_block_count += 1
                elif block_sources and (require_direct_block_coverage or warn_on_inherited_block_coverage):
                    issues.append({
                        "severity": "error" if require_direct_block_coverage else "warning",
                        "message": f"Instructional block relies on section/module source coverage instead of direct block sourceIds: {_block_label(block, block_index)}.",
                        "location": f"{location}.content[{block_index - 1}]",
                    })
                elif not block_sources and (require_direct_block_coverage or warn_on_inherited_block_coverage):
                    issues.append({
                        "severity": "error" if require_direct_block_coverage else "warning",
                        "message": f"Instructional block has no source coverage: {_block_label(block, block_index)}.",
                        "location": f"{location}.content[{block_index - 1}]",
                    })
                block_coverage_rows.append({
                    "block": _block_label(block, block_index),
                    "blockType": block.get("type"),
                    "location": f"{location}.content[{block_index - 1}]",
                    "sectionId": section.get("id"),
                    "status": "direct" if direct_block_sources else "inherited" if block_sources else "missing",
                    "sourceIds": _sorted_sources(block_sources),
                    "directSourceIds": _sorted_sources(direct_block_sources),
                    "inheritedSourceIds": _sorted_sources(inherited_block_sources),
                })

    if not slots and not coverage_map and concept_count:
        issues.append({
            "severity": "warning",
            "message": "Course has concepts but no metadata.sourceSlots; concept-level source support cannot be fully verified.",
            "location": "metadata.sourceSlots",
        })
    coverage_percent = round((covered_concept_count / concept_count) * 100, 2) if concept_count else 100.0
    direct_coverage_percent = round((directly_covered_concept_count / concept_count) * 100, 2) if concept_count else 100.0
    direct_block_coverage_percent = round((directly_sourced_block_count / source_bearing_block_count) * 100, 2) if source_bearing_block_count else 100.0
    if concept_count and coverage_percent < min_concept_coverage:
        issues.append({
            "severity": "warning" if needs_sources else "error",
            "message": f"Required concept source coverage is {coverage_percent}%, below policy minimum {min_concept_coverage}%.",
            "location": "metadata.sourceCoveragePolicy.minimumRequiredConceptCoveragePercent",
        })
    if concept_count and directly_covered_concept_count < concept_count and (require_direct_concept_coverage or warn_on_inherited_concept_coverage):
        inherited_count = concept_count - directly_covered_concept_count
        issues.append({
            "severity": "error" if require_direct_concept_coverage else "warning",
            "message": f"{inherited_count} concepts rely on section-level or inherited source coverage instead of direct concept/block source mappings.",
            "location": "metadata.conceptSourceCoverageMap",
        })
    return {
        "issues": issues,
        "metrics": {
            "conceptCount": concept_count,
            "coveredConceptCount": covered_concept_count,
            "conceptSourceCoveragePercent": coverage_percent,
            "directlyCoveredConceptCount": directly_covered_concept_count,
            "directConceptSourceCoveragePercent": direct_coverage_percent,
            "sourceBearingBlockCount": source_bearing_block_count,
            "directlySourcedBlockCount": directly_sourced_block_count,
            "directBlockSourceCoveragePercent": direct_block_coverage_percent,
            "sourceSlotCount": len(slots),
            "conceptCoverageMapCount": len(coverage_map),
            "sectionCount": section_count,
            "blanketSourceSectionCount": blanket_section_count,
            "citationIssueCount": citation_issue_count,
            "unmappedCitationCount": unmapped_citation_count,
            "inlineCitationIssueCount": inline_citation_issue_count,
        },
        "conceptCoverage": concept_coverage_rows,
        "blockCoverage": block_coverage_rows,
    }
