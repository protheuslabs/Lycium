"""Compatibility imports for course outline from source packet. Abstractions are organized by responsibility."""

from __future__ import annotations
import re
from collections import Counter
from typing import Any
from app.generation_helpers import _title_from_prompt_or_source
from app.course_outline_from_source_packet_inputs import (
    SOURCE_PACKET_OUTLINE_CONTRACT_VERSION,
    COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT,
    TOKEN_RE,
    STOPWORDS,
    GENERIC_BOOK_PHRASES,
    SOURCE_DOCUMENT_MAP_CONTRACT_VERSION,
    BROAD_MODULE_TITLE_TERMS,
    _items,
    _text,
    _tokens,
    _concept_phrase_candidates,
    _source_documents,
    _source_packet_contract,
    _source_packet_quality,
    _course_source_id,
    _source_inventory,
    _document_maps,
    _has_planning_ready_document_map,
    _uses_source_document_map,
    _module_title_is_broad,
    _module_has_specific_handoff,
    _source_ids_for_term,
    _document_text,
    _section_outlines,
    _outline_source_ids,
    _outline_objectives,
    _outline_concepts,
    _has_materialized_outline_content,
    _dedupe_count,
)
from app.course_outline_from_source_packet_quality import (
    build_course_module_outline_quality_report,
)
from app.course_outline_from_source_packet_planning import (
    _document_body_text,
    _title,
    _candidate_terms,
    _candidate_concepts,
    _chunk_concepts,
    _coverage_items,
    _coverage_item_id,
    _coverage_item_title,
    _unique_strings,
    _coverage_must_teach,
    _coverage_buckets,
    _coverage_module_focus,
    _coverage_section_outlines,
    build_outline_from_source_packet,
)
