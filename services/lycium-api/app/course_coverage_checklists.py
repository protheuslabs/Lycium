from __future__ import annotations

import math
import re
from typing import Any

from app.generation_helpers import _stable_id, _title_from_prompt
from app.retrieval import tokenize

from app.course_coverage_checklists_slug import (
    COURSE_COVERAGE_CHECKLIST_CONTRACT,
    COURSE_COVERAGE_ALLOCATION_REPORT_CONTRACT,
    COURSE_COVERAGE_OUTLINE_CONTRACT,
    SOURCE_DOCUMENT_MAP_CONTRACT,
    MAX_REQUIRED_COVERAGE_ITEMS,
    GENERIC_FILLER_TERMS,
    NON_COURSE_DOCUMENT_HEADINGS,
    _slug,
    _unique,
    _int,
    _section_plan,
    _coverage_item,
    TOPIC_CLAUSE_PATTERN,
    FOCUS_CLAUSE_PATTERN,
    COURSE_TOPIC_CLAUSE_PATTERN,
    LEADING_GOAL_VERB_PATTERN,
    SOURCE_REFERENCE_PATTERN,
    _clean_topic_phrase,
    _is_source_reference_phrase,
    _topic_clause_from_prompt,
    _topic_phrases_from_prompt,
    _phrase_is_specific,
    _goal_topics,
    _token_topics,
    _topic_title,
    _topic_keywords,
    _topic_section_plans,
    _generic_seed_terms,
    _coverage_item_id,
    _generic_items,
    _items,
    _document_map_entries,
    _document_title_is_course_relevant,
)




def _source_documents(source_packet: dict[str, Any] | None) -> list[dict[str, Any]]:
    if not isinstance(source_packet, dict):
        return []
    documents = _items(source_packet.get("source_documents") or source_packet.get("sourceDocuments"))
    return documents


def _source_id_for_document(document: dict[str, Any], index: int) -> str:
    for key in ("courseSourceId", "sourceId", "source_public_id", "sourcePublicId", "id"):
        value = str(document.get(key) or "").strip()
        if value:
            return value
    return f"input-source-{index}"


def _document_map_rows(source_packet: dict[str, Any] | None) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for document_index, document in enumerate(_source_documents(source_packet), start=1):
        document_map = document.get("documentMap") if isinstance(document.get("documentMap"), dict) else {}
        planning_entries = document_map.get("coursePlanningEntries")
        entries = _items(planning_entries) if isinstance(planning_entries, list) and planning_entries else _document_map_entries(document_map)
        if not entries:
            continue
        source_id = _source_id_for_document(document, document_index)
        for entry in entries:
            title = str(entry.get("title") or "").strip()
            if not _document_title_is_course_relevant(title):
                continue
            rows.append({**entry, "sourceId": source_id, "documentTitle": str(document.get("title") or "")})
    return rows


def _course_planning_level(rows: list[dict[str, Any]]) -> int | None:
    levels = sorted({_int(row.get("level")) for row in rows if _int(row.get("level")) > 0})
    for level in levels:
        level_count = len([row for row in rows if _int(row.get("level")) == level])
        if level_count >= 3:
            return level
    return levels[0] if levels else None


def _children_for_document_map_entry(entry: dict[str, Any], rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    entry_order = _int(entry.get("order"))
    entry_level = _int(entry.get("level"), 1)
    children: list[dict[str, Any]] = []
    for row in rows:
        row_order = _int(row.get("order"))
        row_level = _int(row.get("level"))
        if row_order <= entry_order:
            continue
        if row_level <= entry_level:
            break
        if row_level == entry_level + 1 and _document_title_is_course_relevant(str(row.get("title") or "")):
            children.append(row)
    return children


def _document_map_section_plans(entry: dict[str, Any], children: list[dict[str, Any]]) -> list[dict[str, Any]]:
    entry_title = str(entry.get("title") or "Course topic").strip()
    child_titles = _unique(
        [
            str(child.get("title") or "").strip()
            for child in children
            if _document_title_is_course_relevant(str(child.get("title") or ""))
        ],
        limit=4,
    )
    if not child_titles:
        return _topic_section_plans(entry_title)
    plans: list[dict[str, Any]] = []
    for child_title in child_titles[:3]:
        keywords = _unique([child_title, entry_title, *_topic_keywords(child_title)], limit=8)
        plans.append(
            _section_plan(
                child_title,
                keywords,
                f"Explain {child_title.lower()} as part of {entry_title.lower()} and apply it to a realistic course problem.",
            )
        )
    return plans


def build_course_coverage_checklist_from_source_packet(
    *,
    prompt: str,
    title: str | None,
    level: str | None = None,
    source_packet: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    rows = _document_map_rows(source_packet)
    planning_level = _course_planning_level(rows)
    if planning_level is None:
        return None
    selected_entries = [
        row
        for row in rows
        if _int(row.get("level")) == planning_level
    ][:MAX_REQUIRED_COVERAGE_ITEMS]
    if len(selected_entries) < 3:
        return None

    resolved_title = title or _title_from_prompt(prompt)
    used_ids: set[str] = set()
    required_items: list[dict[str, Any]] = []
    for entry in selected_entries:
        entry_title = str(entry.get("title") or "").strip()
        children = _children_for_document_map_entry(entry, rows)
        child_titles = [
            str(child.get("title") or "").strip()
            for child in children
            if _document_title_is_course_relevant(str(child.get("title") or ""))
        ]
        must_teach = _unique([entry_title, *child_titles, *_topic_keywords(entry_title)], limit=10)
        item = _coverage_item(
            _coverage_item_id(entry_title, used_ids),
            entry_title,
            description=f"Required coverage item inferred from source document structure: {entry_title}.",
            must_teach=must_teach,
            section_plans=_document_map_section_plans(entry, children),
        )
        item["sourceIds"] = [str(entry.get("sourceId"))] if str(entry.get("sourceId") or "").strip() else []
        item["documentMapEntryId"] = str(entry.get("id") or "")
        item["documentMapPath"] = [str(part) for part in entry.get("path", []) if str(part).strip()] if isinstance(entry.get("path"), list) else [entry_title]
        if isinstance(entry.get("location"), dict):
            item["sourceLocation"] = entry["location"]
        required_items.append(item)

    return {
        "contractVersion": COURSE_COVERAGE_CHECKLIST_CONTRACT,
        "courseKind": "source_document_structure",
        "title": resolved_title,
        "level": level or "unspecified",
        "source": "source_document_map",
        "requiredItems": required_items,
        "sourceStructure": {
            "contractVersion": SOURCE_DOCUMENT_MAP_CONTRACT,
            "planningLevel": planning_level,
            "selectedEntryCount": len(required_items),
            "availableEntryCount": len(rows),
            "sourceDocumentCount": len(_source_documents(source_packet)),
        },
        "policy": {
            "mustAssignEveryRequiredItemToModule": True,
            "mustAssignEveryRequiredItemToSection": True,
            "genericTitleTokensAreNotCoverage": sorted(GENERIC_FILLER_TERMS),
            "preferConceptOutcomesOverTermFrequency": True,
        },
    }


def build_course_coverage_checklist(
    *,
    prompt: str,
    title: str | None = None,
    level: str | None = None,
    goals: list[str] | None = None,
) -> dict[str, Any]:
    resolved_title = title or _title_from_prompt(prompt)
    seed_terms, source = _generic_seed_terms(prompt, resolved_title, goals or [])
    items = _generic_items(seed_terms)
    return {
        "contractVersion": COURSE_COVERAGE_CHECKLIST_CONTRACT,
        "courseKind": "prompt_inferred",
        "title": resolved_title,
        "level": level or "unspecified",
        "source": source,
        "requiredItems": items,
        "policy": {
            "mustAssignEveryRequiredItemToModule": True,
            "mustAssignEveryRequiredItemToSection": True,
            "genericTitleTokensAreNotCoverage": sorted(GENERIC_FILLER_TERMS),
        },
    }


def _allocate_items(items: list[dict[str, Any]], module_count: int) -> list[list[dict[str, Any]]]:
    if not items:
        return []
    bucket_count = max(1, min(module_count, len(items)))
    buckets: list[list[dict[str, Any]]] = []
    for index in range(bucket_count):
        start = math.floor(index * len(items) / bucket_count)
        end = math.floor((index + 1) * len(items) / bucket_count)
        buckets.append(items[start:end] or [items[min(index, len(items) - 1)]])
    return buckets


def _module_title(bucket: list[dict[str, Any]], module_number: int) -> str:
    if len(bucket) == 1:
        return f"Module {module_number}: {bucket[0]['title']}"
    return f"Module {module_number}: {bucket[0]['title']} through {bucket[-1]['title']}"


def _keywords_for_section(plan: dict[str, Any], item: dict[str, Any]) -> list[str]:
    return _unique([*plan.get("mustTeach", []), *item.get("mustTeach", [])], limit=8)


def _must_teach_for_section(plan: dict[str, Any], item: dict[str, Any]) -> list[str]:
    return _unique(plan.get("mustTeach", []) or item.get("mustTeach", []), limit=6)


def build_coverage_allocation_report(
    checklist: dict[str, Any],
    modules: list[dict[str, Any]],
) -> dict[str, Any]:
    required_ids = {
        str(item.get("id"))
        for item in checklist.get("requiredItems", [])
        if isinstance(item, dict) and item.get("id")
    }
    module_ids = {
        str(item_id)
        for module in modules
        for item_id in module.get("assignedCoverageItemIds", [])
        if str(item_id)
    }
    section_ids = {
        str(item_id)
        for module in modules
        for section in module.get("sections", [])
        if isinstance(section, dict)
        for item_id in section.get("assignedCoverageItemIds", [])
        if str(item_id)
    }
    unassigned_module_ids = sorted(required_ids - module_ids)
    unassigned_section_ids = sorted(required_ids - section_ids)
    duplicate_module_assignments = sorted(
        item_id
        for item_id in required_ids
        if sum(1 for module in modules if item_id in module.get("assignedCoverageItemIds", [])) > 1
    )
    return {
        "contractVersion": COURSE_COVERAGE_ALLOCATION_REPORT_CONTRACT,
        "status": "passed"
        if not unassigned_module_ids and not unassigned_section_ids and not duplicate_module_assignments
        else "failed",
        "requiredItemCount": len(required_ids),
        "moduleAssignedItemCount": len(module_ids),
        "sectionAssignedItemCount": len(section_ids),
        "unassignedModuleItemIds": unassigned_module_ids,
        "unassignedSectionItemIds": unassigned_section_ids,
        "duplicateModuleAssignmentIds": duplicate_module_assignments,
    }


def build_outline_from_coverage_checklist(
    *,
    prompt: str,
    desired_module_count: int,
    goals: list[str] | None = None,
    level: str | None = None,
    checklist: dict[str, Any] | None = None,
) -> dict[str, Any]:
    title = _title_from_prompt(prompt)
    checklist = checklist or build_course_coverage_checklist(
        prompt=prompt,
        title=title,
        level=level,
        goals=goals or [],
    )
    items = [item for item in checklist.get("requiredItems", []) if isinstance(item, dict)]
    modules: list[dict[str, Any]] = []
    for module_index, bucket in enumerate(_allocate_items(items, desired_module_count), start=1):
        assigned_ids = [str(item.get("id")) for item in bucket if item.get("id")]
        module_title = _module_title(bucket, module_index)
        module_id = _stable_id("m", title, module_title, str(module_index))
        sections: list[dict[str, Any]] = []
        for item in bucket:
            item_id = str(item.get("id") or _slug(str(item.get("title") or "coverage-item")))
            section_plans = [plan for plan in item.get("sectionPlans", []) if isinstance(plan, dict)]
            for section_index, plan in enumerate(section_plans or [_section_plan(str(item.get("title") or "Coverage item"), item.get("mustTeach", []))], start=1):
                section_title = str(plan.get("title") or item.get("title") or "Coverage section")
                section_id = _stable_id("s", module_id, item_id, section_title, str(section_index))
                keywords = _keywords_for_section(plan, item)
                must_teach = _must_teach_for_section(plan, item)
                sections.append(
                    {
                        "id": section_id,
                        "title": section_title,
                        "learning_objectives": [str(plan.get("learningObjective") or f"Explain {section_title.lower()}.")],
                        "concept_keywords": keywords,
                        "assignedCoverageItemIds": [item_id],
                        "coverageItemId": item_id,
                        "coverageMustTeach": must_teach,
                        "estimated_minutes": 20,
                    }
                )
        modules.append(
            {
                "id": module_id,
                "title": module_title,
                "learning_objectives": [
                    f"Teach {item.get('title')} at {checklist.get('level') or 'intro'} depth."
                    for item in bucket
                    if item.get("title")
                ],
                "assignedCoverageItemIds": assigned_ids,
                "coverageAllocationStatus": "assigned",
                "sections": sections,
            }
        )
    allocation_report = build_coverage_allocation_report(checklist, modules)
    return {
        "contractVersion": COURSE_COVERAGE_OUTLINE_CONTRACT,
        "title": title,
        "shortDescription": f"A best-effort course outline covering required {checklist.get('courseKind', 'course')} topics for {title}.",
        "summary": f"A coverage-checklist outline for {title}; source review is still required before publication.",
        "modules": modules,
        "coverageChecklist": checklist,
        "coverageAllocationReport": allocation_report,
        "provenance": {
            "mode": "coverage-checklist-fallback",
            "courseKind": checklist.get("courseKind"),
            "coverageChecklistContract": checklist.get("contractVersion"),
            "coverageAllocationStatus": allocation_report.get("status"),
            "object_ids": [],
        },
    }
