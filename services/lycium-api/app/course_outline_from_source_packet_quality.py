from __future__ import annotations

from typing import Any
from app.course_outline_from_source_packet_inputs import (
    SOURCE_PACKET_OUTLINE_CONTRACT_VERSION,
    COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT,
    _items,
    _source_documents,
    _source_packet_contract,
    _source_packet_quality,
    _source_inventory,
    _document_maps,
    _has_planning_ready_document_map,
    _uses_source_document_map,
    _module_title_is_broad,
    _module_has_specific_handoff,
    _section_outlines,
    _outline_source_ids,
    _outline_objectives,
    _outline_concepts,
    _has_materialized_outline_content,
    _dedupe_count,
)
from app.course_outline_from_source_packet_planning import (
    _coverage_items,
    _coverage_item_id,
)


def build_course_module_outline_quality_report(
    outline: dict[str, Any] | None,
    *,
    source_packet: dict[str, Any] | None = None,
    desired_module_count: int = 4,
    module_count_is_limit: bool = False,
    sections_per_module: int = 2,
    coverage_checklist: dict[str, Any] | None = None,
) -> dict[str, Any]:
    outline_row = outline if isinstance(outline, dict) else {}
    modules = _items(outline_row.get("modules"))
    source_documents = _source_documents(source_packet)
    source_inventory = _source_inventory(source_packet)
    source_packet_present = isinstance(source_packet, dict)
    source_packet_contract = _source_packet_contract(source_packet)
    source_packet_quality = _source_packet_quality(source_packet)
    required_coverage_items = _coverage_items(coverage_checklist)
    required_coverage_ids = {
        _coverage_item_id(item, index)
        for index, item in enumerate(required_coverage_items, start=1)
    }
    source_quality_status = str(source_packet_quality.get("status") or "").lower()
    try:
        concept_coverage_ratio = float(source_packet_quality.get("conceptCoverageRatio") or 0)
    except (TypeError, ValueError):
        concept_coverage_ratio = 0.0
    uncovered_concepts = [
        str(concept).strip()
        for concept in source_packet_quality.get("uncoveredConceptCandidates", [])
        if str(concept).strip()
    ] if isinstance(source_packet_quality.get("uncoveredConceptCandidates"), list) else []

    requested_modules = max(1, min(20, desired_module_count))
    minimum_modules = 1 if module_count_is_limit else requested_modules
    minimum_sections = max(1, min(6, sections_per_module))
    reasons: list[str] = []
    warnings: list[str] = []
    module_profiles: list[dict[str, Any]] = []
    module_titles: list[str] = []
    section_titles: list[str] = []
    section_count = 0
    titled_module_count = 0
    titled_section_count = 0
    objective_module_count = 0
    concept_module_count = 0
    objective_section_count = 0
    concept_section_count = 0
    source_mapped_module_count = 0
    source_mapped_section_count = 0
    materialized_content_count = 0
    assigned_coverage_ids: list[str] = []

    if source_packet_present:
        if source_packet_contract != "source-packet-v1":
            reasons.append("source_packet_contract_missing")
        if not source_documents:
            reasons.append("source_documents_missing")
        if source_packet_quality and source_quality_status != "usable":
            reasons.append("source_packet_not_usable")
        if source_packet_quality and concept_coverage_ratio < 0.7:
            reasons.append("source_packet_concept_coverage_below_policy")
        if uncovered_concepts:
            reasons.append("uncovered_concepts_remaining")
        if _has_planning_ready_document_map(source_documents) and not _uses_source_document_map(coverage_checklist):
            reasons.append("source_document_map_not_used_for_outline")

    if source_packet_present and outline_row.get("contractVersion") != SOURCE_PACKET_OUTLINE_CONTRACT_VERSION:
        reasons.append("outline_contract_mismatch")
    if not modules:
        reasons.append("module_count_below_policy")
    elif module_count_is_limit and len(modules) > requested_modules:
        reasons.append("module_count_above_limit")
    elif len(modules) < minimum_modules:
        warnings.append("module_count_below_requested_count")

    for module_index, module in enumerate(modules, start=1):
        module_reasons: list[str] = []
        title = str(module.get("title") or "").strip()
        module_titles.append(title)
        if title:
            titled_module_count += 1
        else:
            module_reasons.append("module_title_missing")
        module_sources = _outline_source_ids(module)
        if module_sources:
            source_mapped_module_count += 1
        elif source_inventory:
            module_reasons.append("module_source_ids_missing")
        module_objectives = _outline_objectives(module)
        if module_objectives:
            objective_module_count += 1
        else:
            module_reasons.append("module_objectives_missing")
        module_concepts = _outline_concepts(module)
        if module_concepts:
            concept_module_count += 1
        else:
            module_reasons.append("module_concepts_missing")
        module_coverage_ids = [
            str(item_id).strip()
            for item_id in module.get("assignedCoverageItemIds", [])
            if str(item_id).strip()
        ] if isinstance(module.get("assignedCoverageItemIds"), list) else []
        assigned_coverage_ids.extend(module_coverage_ids)
        sections = _section_outlines(module)
        section_count += len(sections)
        if _has_materialized_outline_content(module):
            materialized_content_count += 1
            module_reasons.append("materialized_content_payload_present")

        section_profiles: list[dict[str, Any]] = []
        for section_index, section in enumerate(sections, start=1):
            section_reasons: list[str] = []
            section_title = str(section.get("title") or "").strip()
            section_titles.append(section_title)
            if section_title:
                titled_section_count += 1
            else:
                section_reasons.append("section_title_missing")
            if _outline_objectives(section):
                objective_section_count += 1
            else:
                section_reasons.append("section_objectives_missing")
            if _outline_concepts(section):
                concept_section_count += 1
            else:
                section_reasons.append("section_concepts_missing")
            if _outline_source_ids(section):
                source_mapped_section_count += 1
            elif source_inventory:
                section_reasons.append("section_source_ids_missing")
            if _has_materialized_outline_content(section):
                materialized_content_count += 1
                section_reasons.append("materialized_content_payload_present")
            section_profiles.append(
                {
                    "sectionIndex": section_index,
                    "title": section_title,
                    "status": "passed" if not section_reasons else "failed",
                    "reasons": sorted(set(section_reasons)),
                    "learningObjectiveCount": len(_outline_objectives(section)),
                    "conceptCount": len(_outline_concepts(section)),
                    "sourceIdCount": len(_outline_source_ids(section)),
                }
            )
            reasons.extend(f"module_{module_index}_section_{section_index}_{reason}" for reason in section_reasons)

        duplicate_section_count = _dedupe_count([profile["title"] for profile in section_profiles])
        if duplicate_section_count:
            module_reasons.append("duplicate_section_titles")
        module_profiles.append(
            {
                "moduleIndex": module_index,
                "title": title,
                "status": "passed" if not module_reasons and all(profile["status"] == "passed" for profile in section_profiles) else "failed",
                "reasons": sorted(set(module_reasons)),
                "sectionCount": len(sections),
                "targetSectionCount": int(module.get("targetSectionCount") or minimum_sections),
                "learningObjectiveCount": len(module_objectives),
                "conceptCount": len(module_concepts),
                "sourceIdCount": len(module_sources),
                "assignedCoverageItemIds": module_coverage_ids,
                "duplicateSectionTitleCount": duplicate_section_count,
                "sections": section_profiles,
            }
        )
        reasons.extend(f"module_{module_index}_{reason}" for reason in module_reasons)

    duplicate_module_title_count = _dedupe_count(module_titles)
    duplicate_section_title_count = _dedupe_count(section_titles)
    broad_module_title_count = sum(1 for title in module_titles if _module_title_is_broad(title))
    unsupported_broad_module_title_count = sum(
        1
        for module, title in zip(modules, module_titles, strict=False)
        if _module_title_is_broad(title) and not _module_has_specific_handoff(module)
    )
    if duplicate_module_title_count:
        reasons.append("duplicate_module_titles")
    if duplicate_section_title_count:
        reasons.append("duplicate_section_titles")
    if unsupported_broad_module_title_count >= max(2, len(modules) // 3):
        warnings.append("broad_single_concept_module_titles")
    assigned_coverage_id_set = set(assigned_coverage_ids)
    unassigned_coverage_ids = sorted(required_coverage_ids - assigned_coverage_id_set)
    duplicate_coverage_assignment_count = sum(
        1
        for item_id in required_coverage_ids
        if assigned_coverage_ids.count(item_id) > 1
    )
    if unassigned_coverage_ids:
        reasons.append("coverage_items_unassigned_to_modules")
    if duplicate_coverage_assignment_count:
        warnings.append("duplicate_coverage_item_module_assignments")

    reasons = sorted(set(reasons))
    warnings = sorted(set(warnings))
    return {
        "contractVersion": COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT,
        "status": "failed" if reasons else "needs_review" if warnings else "passed",
        "passed": not reasons,
        "reasons": reasons,
        "warnings": warnings,
        "metrics": {
            "moduleCount": len(modules),
            "sectionCount": section_count,
            "minimumModuleCount": minimum_modules,
            **({"maximumModuleCount": requested_modules} if module_count_is_limit else {}),
            "minimumSectionsPerModule": minimum_sections,
            "titledModuleCount": titled_module_count,
            "objectiveModuleCount": objective_module_count,
            "conceptModuleCount": concept_module_count,
            "titledSectionCount": titled_section_count,
            "objectiveSectionCount": objective_section_count,
            "conceptSectionCount": concept_section_count,
            "sourceMappedModuleCount": source_mapped_module_count,
            "sourceMappedSectionCount": source_mapped_section_count,
            "duplicateModuleTitleCount": duplicate_module_title_count,
            "duplicateSectionTitleCount": duplicate_section_title_count,
            "broadModuleTitleCount": broad_module_title_count,
            "unsupportedBroadModuleTitleCount": unsupported_broad_module_title_count,
            "materializedContentPayloadCount": materialized_content_count,
            "planningReadyDocumentMapCount": len(
                [
                    document_map
                    for document_map in _document_maps(source_documents)
                    if (
                        document_map.get("quality")
                        if isinstance(document_map.get("quality"), dict)
                        else {}
                    ).get("coursePlanningReady")
                    is True
                    or len(_items(document_map.get("entries"))) >= 6
                ]
            ),
            "sourcePacketContractVersion": source_packet_contract,
            "sourcePacketQualityStatus": source_packet_quality.get("status"),
            "sourcePacketConceptCoverageRatio": concept_coverage_ratio,
            "uncoveredConceptCount": len(uncovered_concepts),
            "sourceDocumentCount": len(source_documents),
            "requiredCoverageItemCount": len(required_coverage_ids),
            "moduleAssignedCoverageItemCount": len(assigned_coverage_id_set & required_coverage_ids),
            "unassignedCoverageItemCount": len(unassigned_coverage_ids),
            "duplicateCoverageAssignmentCount": duplicate_coverage_assignment_count,
        },
        "coverageAllocation": {
            "requiredCoverageItemIds": sorted(required_coverage_ids),
            "assignedCoverageItemIds": sorted(assigned_coverage_id_set & required_coverage_ids),
            "unassignedCoverageItemIds": unassigned_coverage_ids,
        },
        "moduleProfiles": module_profiles,
        "policy": {
            "materializesLearnerContent": False,
            "requiresSourcePacketWhenProvided": True,
            "createsSectionPlans": False,
            "sectionPlansCreatedBy": "module-section-plan-workflow-v1",
            "requiresModuleObjectives": True,
            "requiresModuleConcepts": True,
            "requiresSourceMappingWhenSourcePacketProvided": True,
            "requiresCoverageAssignmentWhenChecklistProvided": True,
        },
    }
