from __future__ import annotations
from typing import Any
from sqlalchemy.orm import Session
from app.course_outline_from_source_packet import build_outline_from_source_packet
from app.course_coverage_checklists import build_outline_from_coverage_checklist
from app.course_source_policy import SOURCE_COVERAGE_POLICY
from app.generation_helpers import (
    COURSE_GENERATION_RULES,
    _catalog_metadata_from_prompt,
    _title_from_prompt,
)
from app.generation_outline import build_outline
from app.models import CourseDraft, CourseSnapshot


def _unique_source_urls(source_urls: list[str] | None) -> list[str]:
    urls: list[str] = []
    seen: set[str] = set()
    for source_url in source_urls or []:
        clean_url = str(source_url).strip()
        if not clean_url or clean_url in seen:
            continue
        seen.add(clean_url)
        urls.append(clean_url)
    return urls


def _string_list(value: Any) -> list[str]:
    return [str(item).strip() for item in value if str(item).strip()] if isinstance(value, list) else []


def source_count_meets_minimum(source_urls: list[str] | None) -> bool:
    return len(_unique_source_urls(source_urls)) >= int(SOURCE_COVERAGE_POLICY["minimumCourseSources"])


def _source_records_from_input_urls(source_urls: list[str], course_title: str) -> list[dict[str, Any]]:
    return [
        {
            "id": f"input-source-{index}",
            "type": "web",
            "title": f"Submitted source {index}",
            "url": source_url,
            "usedByCourseTitles": [course_title],
        }
        for index, source_url in enumerate(source_urls, start=1)
    ]


def source_urls_from_needs_sources_snapshot(snapshot: CourseSnapshot) -> list[str]:
    trace = snapshot.generation_trace if isinstance(snapshot.generation_trace, dict) else {}
    trace_urls = trace.get("source_urls")
    urls: list[str] = [str(url) for url in trace_urls if isinstance(url, str)] if isinstance(trace_urls, list) else []
    structure = snapshot.structure if isinstance(snapshot.structure, dict) else {}
    records = structure.get("sourceRecords")
    if isinstance(records, list):
        urls.extend(str(record.get("url")) for record in records if isinstance(record, dict) and record.get("url"))
    return _unique_source_urls(urls)


def _source_gate_issue_messages(source_gate: dict[str, Any] | None) -> list[str]:
    issues = source_gate.get("issues") if isinstance(source_gate, dict) else None
    if not isinstance(issues, list):
        return []
    messages: list[str] = []
    for issue in issues:
        if isinstance(issue, dict) and isinstance(issue.get("message"), str) and issue["message"].strip():
            messages.append(issue["message"].strip())
    return messages


def _source_gate_artifacts(source_gate: dict[str, Any] | None) -> dict[str, Any]:
    if not isinstance(source_gate, dict):
        return {}
    artifacts = source_gate.get("artifacts")
    return artifacts if isinstance(artifacts, dict) else {}


def _source_need_query(title: str, concept: str) -> list[str]:
    clean_concept = concept.strip() or "course concept"
    return [
        f"{title} {clean_concept} open textbook",
        f"{title} {clean_concept} lecture notes",
        f"{title} {clean_concept} practice problems",
    ]


def _concept_source_needs(title: str, source_gate: dict[str, Any] | None) -> list[dict[str, Any]]:
    artifacts = _source_gate_artifacts(source_gate)
    rows = artifacts.get("conceptCoverage")
    if not isinstance(rows, list):
        return []
    needs: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for row in rows:
        if not isinstance(row, dict):
            continue
        status = str(row.get("status") or "missing")
        if status == "direct":
            continue
        concept = str(row.get("concept") or row.get("title") or "").strip()
        location = str(row.get("location") or row.get("sectionId") or "course").strip()
        key = (concept, location)
        if not concept or key in seen:
            continue
        seen.add(key)
        needs.append(
            {
                "concept": concept,
                "location": location,
                "sectionId": row.get("sectionId"),
                "sourceSectionId": row.get("sourceSectionId"),
                "status": status,
                "sourceTypeHints": ["open_textbook", "lecture_notes", "practice", "video", "simulation", "lab"],
                "suggestedQueries": _source_need_query(title, concept),
            }
        )
    return needs


def _desired_module_count_from_snapshot(snapshot: CourseSnapshot) -> int:
    structure = snapshot.structure if isinstance(snapshot.structure, dict) else {}
    metadata = structure.get("metadata") if isinstance(structure.get("metadata"), dict) else {}
    generation_plan = metadata.get("generationPlan") if isinstance(metadata.get("generationPlan"), dict) else {}
    raw_value = (
        generation_plan.get("desiredModuleCount")
        or metadata.get("desiredModuleCount")
        or (snapshot.generation_trace.get("desired_module_count") if isinstance(snapshot.generation_trace, dict) else None)
    )
    try:
        return max(1, min(20, int(raw_value)))
    except (TypeError, ValueError):
        return 12


def _source_gap_outline(
    session: Session | None,
    *,
    prompt: str,
    title: str,
    level: str | None,
    desired_module_count: int,
    source_packet: dict[str, Any] | None,
) -> dict[str, Any]:
    if isinstance(source_packet, dict):
        outline = build_outline_from_source_packet(
            prompt=prompt,
            source_packet=source_packet,
            desired_module_count=desired_module_count,
        )
        if isinstance(outline, dict) and isinstance(outline.get("modules"), list) and outline.get("modules"):
            return outline

    if session is not None:
        outline = build_outline(
            session,
            prompt=prompt,
            desired_module_count=desired_module_count,
            free_only=False,
            trust_min=0.0,
            level=level,
            learning_goals=[],
        )
        if isinstance(outline, dict) and isinstance(outline.get("modules"), list) and outline.get("modules"):
            return outline

    return build_outline_from_coverage_checklist(
        prompt=prompt or title,
        desired_module_count=desired_module_count,
        level=level,
    )


def _source_gap_sections_for_module(
    module: dict[str, Any],
    *,
    prompt: str,
    source_ids: list[str],
) -> list[dict[str, Any]]:
    sections = module.get("sections") if isinstance(module.get("sections"), list) else []
    planned_sections: list[dict[str, Any]] = []
    course_title = _title_from_prompt(prompt)
    module_id = str(module.get("id") or "")
    module_title = str(module.get("title") or "Planned module")

    for section_index, section in enumerate(sections, start=1):
        if not isinstance(section, dict):
            continue
        section_id = str(section.get("id") or f"{module_id or 'module'}-s{section_index:02d}")
        section_title = str(section.get("title") or f"Planned section {section_index}")
        coverage_item_ids = _string_list(section.get("assignedCoverageItemIds") or section.get("coverageItemIds"))
        coverage_item_id = str(section.get("coverageItemId") or (coverage_item_ids[0] if coverage_item_ids else "")).strip()
        if coverage_item_id and coverage_item_id not in coverage_item_ids:
            coverage_item_ids = [coverage_item_id, *coverage_item_ids]
        coverage_must_teach = _string_list(section.get("coverageMustTeach") or section.get("coverage_must_teach"))
        concept_keywords = (
            _string_list(section.get("concept_keywords") or section.get("conceptKeywords"))
            or coverage_must_teach
        )
        raw_section_source_ids = section.get("sourceIds") or section.get("source_ids") or []
        section_source_ids = [value for value in raw_section_source_ids if isinstance(value, str) and value in source_ids]
        learning_objectives = _string_list(section.get("learning_objectives") or section.get("learningObjectives"))
        primary_concept = (concept_keywords or [section_title])[0].replace("_", " ")
        learning_outcome = str(section.get("learningOutcome") or section.get("learning_outcome") or "").strip()
        if not learning_outcome:
            learning_outcome = f"Explain {primary_concept} and use it in the context of {course_title}."
        if not learning_objectives:
            learning_objectives = [learning_outcome]
        planned_description = str(section.get("description") or section.get("summary") or "").strip()
        if not planned_description:
            concept_text = ", ".join(concept.replace("_", " ") for concept in concept_keywords[:4])
            planned_description = (
                f"Planning reference for section fill: teach {section_title}"
                + (f" through {concept_text}" if concept_text else "")
                + f" as part of {module_title}."
            )
        planned_sections.append(
            {
                "id": section_id,
                "title": section_title,
                "sectionType": "lesson",
                "pageType": "learn",
                "sourceIds": [],
                "description": planned_description,
                "learningObjectives": learning_objectives,
                "estimatedMinutes": int(section.get("estimated_minutes") or 20),
                "assignedCoverageItemIds": coverage_item_ids,
                "coverageItemId": coverage_item_id,
                "coverageMustTeach": coverage_must_teach,
                "metadata": {
                    "generationOutline": {
                        "contractVersion": "section-generation-outline-v1",
                        "role": "section_plan",
                        "planningSource": "outline_before_sources",
                        "moduleOutlineId": module_id,
                        "moduleOutlineTitle": module_title,
                        "sectionOutlineId": section_id,
                        "sectionOutlineTitle": section_title,
                        "plannedDescription": planned_description,
                        "plannedLearningOutcome": learning_outcome,
                        "plannedConceptKeywords": concept_keywords,
                        "plannedLearningObjectives": learning_objectives,
                        "plannedSourceIds": section_source_ids,
                        "candidateSourceIds": section_source_ids,
                        "assignedCoverageItemIds": coverage_item_ids,
                        "coverageItemId": coverage_item_id,
                        "coverageMustTeach": coverage_must_teach,
                        "sourceNeeds": [
                            f"Add sources that can support learner-facing content for {concept}."
                            for concept in (concept_keywords or [section_title])[:4]
                        ],
                        "contentStatus": "planned_empty",
                        "nextWorkflow": "section_fill",
                        "rebuildScopes": ["section_plan", "section_content"],
                        "sourceReviewRequired": True,
                    }
                },
                "content": [],
                "citations": [],
            }
        )

    if planned_sections:
        return planned_sections

    section_id = f"{module_id or 'module'}-source-gap"
    section_title = f"Introduction to {module_title}"
    planned_description = f"Planning reference for section fill: introduce the main ideas in {module_title} and connect them to {course_title}."
    learning_outcome = f"Explain the main ideas in {module_title} and identify which source evidence is still needed."
    return [
        {
            "id": section_id,
            "title": section_title,
            "sectionType": "lesson",
            "pageType": "learn",
            "sourceIds": [],
            "description": planned_description,
            "learningObjectives": [learning_outcome],
            "estimatedMinutes": 20,
            "metadata": {
                "generationOutline": {
                    "contractVersion": "section-generation-outline-v1",
                    "role": "section_plan",
                    "planningSource": "outline_before_sources",
                    "moduleOutlineId": module_id,
                    "moduleOutlineTitle": module_title,
                    "sectionOutlineId": section_id,
                    "sectionOutlineTitle": section_title,
                    "plannedDescription": planned_description,
                    "plannedLearningOutcome": learning_outcome,
                    "plannedConceptKeywords": [],
                    "plannedLearningObjectives": [learning_outcome],
                    "plannedSourceIds": [],
                    "candidateSourceIds": [],
                    "sourceNeeds": [f"Add sources that can support learner-facing content for {module_title}."],
                    "contentStatus": "planned_empty",
                    "nextWorkflow": "section_fill",
                    "rebuildScopes": ["section_plan", "section_content"],
                    "sourceReviewRequired": True,
                }
            },
            "content": [],
            "citations": [],
        }
    ]


def _needs_sources_structure(
    *,
    title: str,
    prompt: str,
    level: str | None,
    language: str,
    source_policy: str,
    expected_duration_minutes: int | None,
    category: str,
    department: str,
    source_ids: list[str],
    source_records: list[dict[str, Any]],
    gap: dict[str, Any],
    generation_readiness: dict[str, Any],
    outline: dict[str, Any],
) -> dict[str, Any]:
    modules = outline.get("modules") if isinstance(outline.get("modules"), list) else []
    structured_modules = [
        {
            "id": str(module.get("id") or f"source-gap-module-{index}"),
            "title": str(module.get("title") or f"Module {index}"),
            "sourceIds": source_ids,
            "learningObjectives": module.get("learning_objectives", []),
            "assignedCoverageItemIds": _string_list(module.get("assignedCoverageItemIds")),
            "coverageAllocationStatus": module.get("coverageAllocationStatus"),
            "sections": _source_gap_sections_for_module(module, prompt=prompt, source_ids=source_ids),
        }
        for index, module in enumerate(modules, start=1)
        if isinstance(module, dict)
    ]

    if not structured_modules:
        module_title = f"Module 1: Foundations of {title}"
        structured_modules = [
            {
                "id": "best-effort-foundations",
                "title": module_title,
                "sourceIds": source_ids,
                "learningObjectives": [f"Explain foundational ideas in {title}."],
                "sections": _source_gap_sections_for_module(
                    {
                        "id": "best-effort-foundations",
                        "title": module_title,
                        "sections": [
                            {
                                "id": "best-effort-foundations-overview",
                                "title": f"Foundational ideas in {title}",
                                "learning_objectives": [f"Explain foundational ideas in {title}."],
                                "concept_keywords": ["foundations"],
                                "estimated_minutes": 20,
                            }
                        ],
                    },
                    prompt=prompt,
                    source_ids=source_ids,
                ),
            }
        ]

    coverage_checklist = outline.get("coverageChecklist") if isinstance(outline.get("coverageChecklist"), dict) else {}
    coverage_report = (
        outline.get("coverageAllocationReport")
        if isinstance(outline.get("coverageAllocationReport"), dict)
        else {}
    )
    metadata: dict[str, Any] = {
        "prompt": prompt,
        "generationPrompt": prompt,
        "generationRequest": {
            "contractVersion": "course-generation-request-reference-v1",
            "prompt": prompt,
            "language": language,
            "level": level,
            "sourcePolicy": source_policy,
            "expectedDurationMinutes": expected_duration_minutes,
        },
        "pacingLabel": "Week" if any(str(module.get("title") or "").startswith("Week ") for module in modules if isinstance(module, dict)) else "Module",
        "status": "needs_sources",
        "version": 1,
        "durationMinutes": expected_duration_minutes,
        "sourceCoveragePolicy": SOURCE_COVERAGE_POLICY,
        "sourceGaps": [gap],
        "generationReadiness": generation_readiness,
        "generationPlan": {
            "status": ["scoped", "outline_planned", "sections_planned", "needs_sources"],
            "mode": "outline_first_empty_section_plan",
            "message": str(gap.get("description") or ""),
            "desiredModuleCount": len(structured_modules),
            "moduleOutlines": modules,
            "planningSource": str(outline.get("provenance", {}).get("mode") or "outline"),
            "coverageChecklistContract": str(coverage_checklist.get("contractVersion") or ""),
            "coverageAllocationStatus": str(coverage_report.get("status") or ""),
            "nextWorkflow": "section_fill",
            "rebuildScopes": ["course_outline", "module_outline", "section_plan", "section_content"],
        },
        "courseBuildOutline": outline,
        "courseGenerationRules": [COURSE_GENERATION_RULES],
    }
    if coverage_checklist:
        metadata["courseCoverageChecklist"] = coverage_checklist
    if coverage_report:
        metadata["courseCoverageAllocationReport"] = coverage_report

    return {
        "title": title,
        "shortDescription": str(
            outline.get("shortDescription")
            or f"A best-effort course draft covering the foundations and applications of {title}."
        ),
        "difficultyLevel": level or "undergrad",
        "category": category,
        "department": department,
        "tags": _catalog_metadata_from_prompt(prompt)["tags"],
        "learningTypes": [],
        "orderMandatory": False,
        "sourceIds": source_ids,
        "sourceRecords": source_records,
        "metadata": metadata,
        "modules": structured_modules,
    }
