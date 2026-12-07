from __future__ import annotations

import re
from collections import Counter
from typing import Any
from app.generation_helpers import _title_from_prompt_or_source
from app.course_outline_from_source_packet_inputs import (
    SOURCE_PACKET_OUTLINE_CONTRACT_VERSION,
    _items,
    _text,
    _tokens,
    _concept_phrase_candidates,
    _source_documents,
    _source_inventory,
    _source_ids_for_term,
    _document_text,
    _outline_source_ids,
)


def _document_body_text(document: dict[str, Any]) -> str:
    return _text(document.get("text") or document.get("rawText") or document.get("content") or document.get("extracted_text"))


def _title(value: str) -> str:
    clean = re.sub(r"[_\\/-]+", " ", value).strip()
    clean = re.sub(r"\s+", " ", clean)
    if not clean:
        return "Course Topic"
    words: list[str] = []
    for word in clean.split(" "):
        letters = re.sub(r"[^A-Za-z]", "", word)
        if len(letters) > 1 and letters.isupper():
            words.append(word)
            continue
        if any(character.isupper() for character in word[1:]) and any(character.islower() for character in word):
            words.append(word)
            continue
        words.append(word[:1].upper() + word[1:].lower())
    return " ".join(words)


def _candidate_terms(prompt: str, source_packet: dict[str, Any] | None, limit: int) -> list[str]:
    counter: Counter[str] = Counter(_tokens(prompt))
    for document in _source_documents(source_packet):
        document_tokens = _tokens(_document_text(document))
        counter.update(document_tokens[:350])
    terms = [term for term, _count in counter.most_common(max(limit * 3, limit))]
    deduped: list[str] = []
    for term in terms:
        if any(term in existing or existing in term for existing in deduped):
            continue
        deduped.append(term)
        if len(deduped) >= limit:
            break
    return deduped or ["foundations", "methods", "application", "review"][:limit]


def _candidate_concepts(prompt: str, source_packet: dict[str, Any] | None, limit: int) -> list[str]:
    counter: Counter[str] = Counter()
    for document in _source_documents(source_packet):
        for phrase in _concept_phrase_candidates(_document_body_text(document), limit * 3):
            counter[phrase] += 3
    for phrase in _concept_phrase_candidates(prompt, limit):
        counter[phrase] += 1

    concepts: list[str] = []
    for concept, _count in counter.most_common(max(limit * 3, limit)):
        if any(concept in existing or existing in concept for existing in concepts):
            continue
        concepts.append(concept)
        if len(concepts) >= limit:
            break
    return concepts or _candidate_terms(prompt, source_packet, limit)


def _chunk_concepts(concepts: list[str], module_count: int) -> list[list[str]]:
    if not concepts:
        return []
    chunks: list[list[str]] = [[] for _ in range(max(1, module_count))]
    for index, concept in enumerate(concepts):
        chunks[index % len(chunks)].append(concept)
    return chunks


def _coverage_items(coverage_checklist: dict[str, Any] | None) -> list[dict[str, Any]]:
    checklist = coverage_checklist if isinstance(coverage_checklist, dict) else {}
    return [item for item in checklist.get("requiredItems", []) if isinstance(item, dict)]


def _coverage_item_id(item: dict[str, Any], index: int) -> str:
    clean = str(item.get("id") or "").strip()
    return clean or f"coverage-item-{index}"


def _coverage_item_title(item: dict[str, Any], index: int) -> str:
    return str(item.get("title") or item.get("name") or f"Coverage Item {index}").strip()


def _unique_strings(values: list[Any], *, limit: int | None = None) -> list[str]:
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


def _coverage_must_teach(items: list[dict[str, Any]]) -> list[str]:
    values: list[Any] = []
    for index, item in enumerate(items, start=1):
        values.append(_coverage_item_title(item, index))
        if isinstance(item.get("mustTeach"), list):
            values.extend(item["mustTeach"])
    return _unique_strings(values, limit=16)


def _coverage_buckets(items: list[dict[str, Any]], module_count: int) -> list[list[dict[str, Any]]]:
    if not items:
        return []
    bucket_count = max(1, min(module_count, len(items)))
    buckets: list[list[dict[str, Any]]] = []
    for index in range(bucket_count):
        start = index * len(items) // bucket_count
        end = (index + 1) * len(items) // bucket_count
        buckets.append(items[start:end] or [items[min(index, len(items) - 1)]])
    return buckets


def _coverage_module_focus(bucket: list[dict[str, Any]], module_index: int) -> str:
    titles = [_coverage_item_title(item, index) for index, item in enumerate(bucket, start=1)]
    if not titles:
        return f"Module {module_index}"
    if len(titles) == 1:
        return titles[0]
    return f"{titles[0]} through {titles[-1]}"


def _coverage_section_outlines(
    *,
    bucket: list[dict[str, Any]],
    module_index: int,
    module_source_ids: list[str],
    source_inventory: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    sections: list[dict[str, Any]] = []
    for item_index, item in enumerate(bucket, start=1):
        item_id = _coverage_item_id(item, item_index)
        item_title = _coverage_item_title(item, item_index)
        item_source_ids = _outline_source_ids(item)
        section_plans = _items(item.get("sectionPlans"))
        for section_index, section_plan in enumerate(section_plans or [{}], start=1):
            title = str(section_plan.get("title") or f"{item_title} foundations").strip()
            must_teach = _unique_strings(
                [
                    *(section_plan.get("mustTeach") if isinstance(section_plan.get("mustTeach"), list) else []),
                    *(item.get("mustTeach") if isinstance(item.get("mustTeach"), list) else []),
                    item_title,
                ],
                limit=8,
            )
            primary_term = " ".join(must_teach) or item_title
            section_source_ids = (
                _outline_source_ids(section_plan)
                or item_source_ids
                or _source_ids_for_term(primary_term, source_inventory)
                or module_source_ids
            )
            sections.append(
                {
                    "id": f"course-template-m{module_index:02d}-i{item_index:02d}-s{section_index:02d}",
                    "title": title,
                    "learning_objectives": [
                        str(section_plan.get("learningObjective") or f"Explain {title.lower()} as part of {item_title.lower()}.")
                    ],
                    "concept_keywords": must_teach,
                    "assignedCoverageItemIds": [item_id],
                    "coverageItemId": item_id,
                    "coverageMustTeach": must_teach,
                    "sourceIds": section_source_ids,
                    "estimated_minutes": 25,
                    "planningSource": "course_template_coverage",
                }
            )
    return sections


def build_outline_from_source_packet(
    *,
    prompt: str,
    source_packet: dict[str, Any] | None,
    desired_module_count: int = 4,
    sections_per_module: int = 2,
    include_section_outlines: bool = True,
    coverage_checklist: dict[str, Any] | None = None,
) -> dict[str, Any]:
    module_count = max(1, min(20, desired_module_count))
    section_count = max(2, min(6, sections_per_module))
    resolved_title = _title_from_prompt_or_source(prompt, source_packet)
    coverage_items = _coverage_items(coverage_checklist)
    coverage_buckets = _coverage_buckets(coverage_items, module_count)
    terms = [_coverage_module_focus(bucket, index) for index, bucket in enumerate(coverage_buckets, start=1)] or _candidate_terms(prompt, source_packet, module_count)
    concept_candidates = _candidate_concepts(prompt, source_packet, max(module_count * section_count * 2, module_count))
    concept_chunks = _chunk_concepts(concept_candidates, module_count)
    source_inventory = _source_inventory(source_packet)
    modules: list[dict[str, Any]] = []

    for module_index, term in enumerate(terms, start=1):
        coverage_bucket = coverage_buckets[module_index - 1] if module_index - 1 < len(coverage_buckets) else []
        coverage_must_teach = _coverage_must_teach(coverage_bucket)
        assigned_coverage_ids = [_coverage_item_id(item, index) for index, item in enumerate(coverage_bucket, start=1)]
        fallback_concepts = concept_chunks[module_index - 1] if module_index - 1 < len(concept_chunks) else [term]
        module_concepts = coverage_must_teach or fallback_concepts
        module_focus = term if coverage_bucket else module_concepts[0] if module_concepts else term
        module_title = f"Module {module_index}: {_title(module_focus)}"
        module_source_ids = _source_ids_for_term(" ".join(module_concepts), source_inventory)
        if coverage_bucket:
            checklist_source_ids = _unique_strings(
                [
                    source_id
                    for item in coverage_bucket
                    for source_id in _outline_source_ids(item)
                ]
            )
            if checklist_source_ids:
                module_source_ids = checklist_source_ids
            sections = _coverage_section_outlines(
                bucket=coverage_bucket,
                module_index=module_index,
                module_source_ids=module_source_ids,
                source_inventory=source_inventory,
            )
        else:
            sections = []
            for section_index in range(1, section_count + 1):
                focus = "Foundations" if section_index == 1 else "Applied Practice" if section_index == 2 else f"Extension {section_index}"
                concept_index = (section_index - 1) % max(1, len(module_concepts))
                primary_concept = module_concepts[concept_index] if module_concepts else term
                nearby_concepts = module_concepts[concept_index : concept_index + 2] or [primary_concept]
                section_title = f"{_title(primary_concept)} {focus}"
                section_concepts = list(dict.fromkeys(nearby_concepts))
                section_source_ids = _source_ids_for_term(primary_concept, source_inventory) or module_source_ids
                sections.append(
                    {
                        "id": f"source-packet-m{module_index:02d}-s{section_index:02d}",
                        "title": section_title,
                        "learning_objectives": [
                            f"Explain {_title(primary_concept).lower()} using the accepted source packet evidence.",
                            f"Identify source-backed concepts that belong in {section_title.lower()}.",
                        ],
                        "concept_keywords": section_concepts,
                        "sourceIds": section_source_ids,
                        "estimated_minutes": 25,
                        "planningSource": "source_packet",
                    }
                )
        module: dict[str, Any] = {
            "id": f"source-packet-m{module_index:02d}",
            "title": module_title,
            "learning_objectives": [
                f"Use source packet evidence to organize {_title(module_focus).lower()} into teachable lessons."
            ],
            "targetSectionCount": section_count,
            "sectionPlanPolicy": {
                "contractVersion": "module-section-plan-policy-v1",
                "defaultSectionCount": section_count,
                "nextWorkflow": "module-section-plan-workflow-v1",
            },
            "concept_keywords": module_concepts,
            "sourceIds": module_source_ids,
            "planningSource": "course_template_coverage" if coverage_bucket else "source_packet",
        }
        if assigned_coverage_ids:
            module["assignedCoverageItemIds"] = assigned_coverage_ids
            module["coverageMustTeach"] = coverage_must_teach
            module["coverageAllocationStatus"] = "assigned"
            module["targetSectionCount"] = len(sections) or section_count
            module["lessonTitles"] = [str(section.get("title")) for section in sections if str(section.get("title") or "").strip()]
            module["sectionPlanHints"] = sections
            module["coverageChecklistContract"] = coverage_checklist.get("contractVersion") if isinstance(coverage_checklist, dict) else None
        if include_section_outlines:
            module["sections"] = sections
        modules.append(module)

    outline = {
        "contractVersion": SOURCE_PACKET_OUTLINE_CONTRACT_VERSION,
        "title": resolved_title,
        "shortDescription": f"Draft outline derived from source packet evidence for {resolved_title}.",
        "summary": "This is a planning outline derived from accepted source-packet evidence, not final learner-facing content.",
        "modules": modules,
        "provenance": {
            "mode": "source_packet",
            "sourceDocumentCount": len(_source_documents(source_packet)),
            "sourcePacketContract": source_packet.get("contract_version") if isinstance(source_packet, dict) else None,
            "conceptCandidateCount": len(concept_candidates),
            "conceptCandidates": concept_candidates[:40],
            "coverageChecklistContract": coverage_checklist.get("contractVersion") if isinstance(coverage_checklist, dict) else None,
            "coverageRequiredItemCount": len(coverage_items),
            "sourceIdMap": [
                {
                    "courseSourceId": source["sourceId"],
                    "sourceRef": source["sourceRef"],
                    "snapshotRef": source["snapshotRef"],
                    "url": source["url"],
                }
                for source in source_inventory
            ],
        },
    }
    if isinstance(coverage_checklist, dict):
        outline["courseCoverageChecklist"] = coverage_checklist
    return outline
