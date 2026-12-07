from __future__ import annotations

from copy import deepcopy
from datetime import UTC, datetime
import re
from typing import Any

from sqlalchemy.orm.attributes import flag_modified

from app.course_build_tasks import transition_course_build_task_from_source_packet
from app.course_block_policy import supports_worked_example
from app.models import CourseSnapshot

from app.active_course_generation_items import (
    _items,
    _strings,
    _source_documents,
    _source_records,
    _source_ids,
    _source_ids_from_plan,
    _slug,
    _source_packet_ready,
    _metadata,
    _active_plan_from_outline,
    _active_plan,
    _first_pending_batch,
    _concepts_for_module,
    _concepts_for_section,
    _question_set,
    _lesson_sections_from_plan,
)





def _module_from_plan(module_plan: dict[str, Any], *, source_ids: list[str]) -> dict[str, Any]:
    module_index = int(module_plan.get("moduleIndex") or 1)
    module_title = str(module_plan.get("title") or f"Module {module_index}")
    module_source_ids = _source_ids_from_plan(module_plan, source_ids)
    lesson_sections = _lesson_sections_from_plan(module_plan, source_ids=source_ids)
    summary_concepts = [
        concept
        for section in lesson_sections
        for block in _items(section.get("content"))
        if block.get("type") == "conceptCard"
        for concept in [str(block.get("title") or "")]
        if concept
    ]
    quiz_concepts = summary_concepts[:6] or _concepts_for_module(module_plan, module_title)
    return {
        "id": f"active-module-{module_index:02d}",
        "title": module_title,
        "sourceIds": module_source_ids,
        "sections": [
            *lesson_sections,
            {
                "id": f"active-m{module_index:02d}-quiz",
                "title": f"Quiz: {quiz_concepts[0].title()}",
                "pageType": "apply",
                "sectionType": "assessment",
                "sourceIds": module_source_ids[:1],
                "content": [{"type": "quiz", "questions": _question_set(quiz_concepts), "sourceIds": module_source_ids[:1]}],
            },
            {
                "id": f"active-m{module_index:02d}-summary",
                "title": f"Module {module_index} Concept Review",
                "pageType": "learn",
                "sectionType": "summary",
                "sourceIds": module_source_ids[:1],
                "content": [
                    {"type": "heading", "title": "Module concepts", "sourceIds": module_source_ids[:1]},
                    *[
                        {
                            "type": "conceptCard",
                            "title": concept,
                            "description": f"Review concept for {concept}.",
                            "sourceSectionId": lesson_sections[min(index, len(lesson_sections) - 1)]["id"],
                            "sourceIds": lesson_sections[min(index, len(lesson_sections) - 1)]["sourceIds"],
                        }
                        for index, concept in enumerate(summary_concepts[:6])
                    ],
                ],
            },
        ],
    }


def _source_mapping_rows(generated_modules: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    slots: list[dict[str, Any]] = []
    coverage_rows: list[dict[str, Any]] = []
    seen_slots: set[str] = set()
    for module in generated_modules:
        for section in _items(module.get("sections")):
            section_source_ids = _strings(section.get("sourceIds"))
            if not section_source_ids:
                continue
            concepts = [
                block
                for block in _items(section.get("content"))
                if block.get("type") == "conceptCard" and str(block.get("title") or "").strip()
            ]
            for concept in concepts:
                title = str(concept.get("title") or "")
                concept_id = _slug(title)
                slot_id = f"active-slot-{concept_id}"
                if slot_id not in seen_slots:
                    seen_slots.add(slot_id)
                    slots.append(
                        {
                            "id": slot_id,
                            "conceptId": concept_id,
                            "concept": title,
                            "title": title,
                            "primarySourceId": section_source_ids[0],
                            "fallbackSourceIds": section_source_ids[1:],
                            "sectionIds": [str(section.get("id") or "")],
                            "coverageStatus": "verified",
                            "replacementPolicy": "review_required",
                        }
                    )
                coverage_rows.append(
                    {
                        "conceptId": concept_id,
                        "title": title,
                        "primarySourceId": section_source_ids[0],
                        "fallbackSourceIds": section_source_ids[1:],
                        "sectionIds": [str(section.get("id") or "")],
                        "coverageStatus": "verified",
                    }
                )
    return slots, coverage_rows


def _merge_rows(existing: Any, rows: list[dict[str, Any]], key: str) -> list[dict[str, Any]]:
    merged = [row for row in existing if isinstance(row, dict)] if isinstance(existing, list) else []
    existing_keys = {str(row.get(key) or "") for row in merged}
    for row in rows:
        row_key = str(row.get(key) or "")
        if row_key and row_key in existing_keys:
            continue
        merged.append(row)
        if row_key:
            existing_keys.add(row_key)
    return merged


def _update_plan(plan: dict[str, Any], generated_indexes: set[int], batch_index: int) -> dict[str, Any]:
    planned_modules = _items(plan.get("plannedModules"))
    for module in planned_modules:
        if int(module.get("moduleIndex") or -1) in generated_indexes:
            module["status"] = "generated"
    batches = _items(plan.get("batches"))
    if not batches:
        batches = [{"batchIndex": batch_index, "moduleIndexes": sorted(generated_indexes), "status": "generated"}]
    matched_batch = False
    for batch in batches:
        if int(batch.get("batchIndex") or -1) == batch_index or set(int(value) for value in batch.get("moduleIndexes") or []) == generated_indexes:
            matched_batch = True
            batch["status"] = "generated"
            batch["generatedAt"] = datetime.now(UTC).isoformat()
    if not matched_batch:
        batches.append(
            {
                "batchIndex": batch_index,
                "moduleIndexes": sorted(generated_indexes),
                "status": "generated",
                "generatedAt": datetime.now(UTC).isoformat(),
            }
        )
    complete = bool(planned_modules) and all(str(module.get("status") or "") == "generated" for module in planned_modules)
    plan["plannedModules"] = planned_modules
    plan["batches"] = batches
    plan["status"] = "complete" if complete else "partially_generated"
    return plan


def _active_course_build_task(task: dict[str, Any] | None, source_packet: dict[str, Any] | None, *, complete: bool) -> dict[str, Any]:
    next_task = transition_course_build_task_from_source_packet(task, source_packet=source_packet)
    next_task.update(
        {
            "status": "section_generation_ready",
            "currentStage": "section_generation_ready",
            "nextAction": "run_quality_review" if complete else "generate_course_sections",
            "requiredInputs": ["quality_report"] if complete else ["section_generation"],
            "transitionStatus": "advanced",
            "transitionReason": (
                "Active generation completed all planned module batches."
                if complete
                else "Active generation produced a source-backed module batch."
            ),
        }
    )
    return next_task


def generate_active_course_batch(
    course: CourseSnapshot,
    *,
    source_packet: dict[str, Any] | None = None,
    batch_index: int | None = None,
    module_count: int = 2,
) -> CourseSnapshot:
    structure = deepcopy(course.structure or {})
    metadata = _metadata(structure)
    plan = _active_plan(structure)

    if not _source_packet_ready(source_packet):
        raise ValueError("Active generation requires a usable source-packet-v1 with adequate concept coverage.")

    records = _source_records(source_packet)
    if not records:
        raise ValueError("Active generation requires at least one source document in the source packet.")

    existing_source_records = _items(structure.get("sourceRecords"))
    existing_source_ids = {str(record.get("id") or "") for record in existing_source_records}
    merged_source_records = [*existing_source_records, *[record for record in records if record["id"] not in existing_source_ids]]
    source_ids = _source_ids(merged_source_records)

    batch = _first_pending_batch(plan, max(1, min(4, module_count)))
    if batch_index is not None:
        matches = [candidate for candidate in _items(plan.get("batches")) if int(candidate.get("batchIndex") or -1) == batch_index]
        if matches:
            batch = matches[0]
    if str(batch.get("status") or "") in {"generated", "complete"}:
        raise ValueError("Active-generation batch has already been generated.")
    module_indexes = {int(value) for value in batch.get("moduleIndexes") or [] if str(value).isdigit()}
    planned_modules = [
        module
        for module in _items(plan.get("plannedModules"))
        if int(module.get("moduleIndex") or -1) in module_indexes
    ]
    if not planned_modules:
        raise ValueError("No pending active-generation modules were available.")

    existing_modules = _items(structure.get("modules"))
    generated_modules = [_module_from_plan(module, source_ids=source_ids) for module in planned_modules]
    generated_module_ids = {module["id"] for module in generated_modules}
    merged_modules = [module for module in existing_modules if str(module.get("id") or "") not in generated_module_ids]
    merged_modules.extend(generated_modules)

    plan = _update_plan(plan, {int(module.get("moduleIndex") or -1) for module in planned_modules}, int(batch.get("batchIndex") or 1))
    source_slots, coverage_rows = _source_mapping_rows(generated_modules)
    metadata["activeGenerationPlan"] = plan
    metadata["courseBuildTask"] = _active_course_build_task(
        metadata.get("courseBuildTask"),
        source_packet,
        complete=plan["status"] == "complete",
    )
    metadata["status"] = "generated" if plan["status"] == "complete" else "partially_generated"
    metadata.setdefault("pacingLabel", "Module")
    metadata.setdefault(
        "scope",
        {
            "audience": "self-directed learner",
            "level": str(course.level or "intermediate"),
            "duration": "module-paced",
            "outcome": f"Use source-backed concepts from {course.title}.",
        },
    )
    if plan.get("planningSource") == "course_build_outline":
        generation_plan = metadata.get("generationPlan") if isinstance(metadata.get("generationPlan"), dict) else {}
        generation_plan.setdefault("planningSource", "source_packet_outline")
        generation_plan.setdefault("activeGenerationMode", "module_batches")
        metadata["generationPlan"] = generation_plan
    metadata["sourceSlots"] = _merge_rows(metadata.get("sourceSlots"), source_slots, "id")
    metadata["conceptSourceCoverageMap"] = _merge_rows(metadata.get("conceptSourceCoverageMap"), coverage_rows, "conceptId")
    metadata["sourceCoveragePolicy"] = {
        **(metadata.get("sourceCoveragePolicy") if isinstance(metadata.get("sourceCoveragePolicy"), dict) else {}),
        "minimumRequiredConceptCoveragePercent": 70,
    }
    metadata["sourceCorpusSynthesis"] = {
        **(metadata.get("sourceCorpusSynthesis") if isinstance(metadata.get("sourceCorpusSynthesis"), dict) else {}),
        "sourcePacket": source_packet,
        "metrics": {
            **(
                metadata.get("sourceCorpusSynthesis", {}).get("metrics")
                if isinstance(metadata.get("sourceCorpusSynthesis"), dict)
                and isinstance(metadata.get("sourceCorpusSynthesis", {}).get("metrics"), dict)
                else {}
            ),
            "includedSourceCount": len(merged_source_records),
            "submittedSourceCount": max(len(merged_source_records), len(_source_documents(source_packet))),
            "excludedSourceCount": 0,
        },
    }
    structure.update(
        {
            "metadata": metadata,
            "sourceRecords": merged_source_records,
            "sourceIds": source_ids,
            "modules": merged_modules,
        }
    )
    if not structure.get("shortDescription"):
        structure["shortDescription"] = f"Actively generated draft for {course.title}."

    course.structure = structure
    course.status = "generated"
    trace = course.generation_trace if isinstance(course.generation_trace, dict) else {}
    trace["activeGeneration"] = {
        "contractVersion": "active-course-generation-run-v1",
        "status": plan["status"],
        "batchIndex": int(batch.get("batchIndex") or 1),
        "generatedModuleIndexes": sorted(int(module.get("moduleIndex") or -1) for module in planned_modules),
        "sourcePacketQuality": source_packet.get("quality") if isinstance(source_packet, dict) else None,
        "generatedAt": datetime.now(UTC).isoformat(),
    }
    course.generation_trace = trace
    flag_modified(course, "structure")
    flag_modified(course, "generation_trace")
    return course
