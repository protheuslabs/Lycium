from __future__ import annotations

from typing import Any
from app.course_agent_assembly import _module_lesson_outlines, _source_ids_from_outline
from app.course_agent_staged_support import _with_generation_outline_metadata
from app.course_outline_from_source_packet import COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT, build_course_module_outline_quality_report, build_outline_from_source_packet
from app.course_planning_contracts import allocate_instructional_minutes
from app.course_generation_stage_registry import COURSE_MODULE_OUTLINE_CONTRACT, COURSE_WRAPPER_GENERATION_CONTRACT, MODULE_SECTION_PLAN_CONTRACT
from app.program_course_scaffold import COURSE_WRAPPER_QUALITY_REPORT_CONTRACT, build_course_scaffold_plan, build_course_wrapper_quality_report
from app.course_generation_stage_support import (
    _items,
    _strings,
    _workflow_result,
    _issue,
    _status_from_issues,
)


def run_course_wrapper_generation_workflow(
    program: dict[str, Any],
    *,
    known_course_ids: set[str] | None = None,
    known_courses: list[dict[str, Any]] | None = None,
    course_scaffold_plan: dict[str, Any] | None = None,
) -> dict[str, Any]:
    groups = _items(program.get("requirementGroups"))
    plan = (
        dict(course_scaffold_plan)
        if isinstance(course_scaffold_plan, dict)
        else build_course_scaffold_plan(groups, known_course_ids=known_course_ids, known_courses=known_courses)
    )
    courses = _items(plan.get("courses"))
    wrappers = [course for course in courses if course.get("action") == "create_empty_course"]
    linked_courses = [course for course in courses if course.get("action") == "link_existing_course"]
    quality_report = (
        dict(plan.get("courseWrapperQualityReport"))
        if isinstance(plan.get("courseWrapperQualityReport"), dict)
        else build_course_wrapper_quality_report(courses)
    )
    issues: list[dict[str, Any]] = []
    if not courses:
        issues.append(_issue("error", "Course wrapper generation did not produce course actions.", "courses"))
    if wrappers and not all(isinstance(course.get("courseBuildTask"), dict) for course in wrappers):
        issues.append(_issue("error", "Every wrapper course needs a courseBuildTask.", "courses[].courseBuildTask"))
    if quality_report.get("contractVersion") != COURSE_WRAPPER_QUALITY_REPORT_CONTRACT:
        issues.append(_issue("error", "Course wrapper quality report has the wrong contract version.", "courseWrapperQualityReport"))
    for profile in _items(quality_report.get("failedProfiles")):
        course_id = str(profile.get("courseId") or profile.get("title") or "unknown")
        reasons = ", ".join(_strings(profile.get("reasons"))) or "unknown wrapper quality failure"
        issues.append(_issue("error", f"Course wrapper '{course_id}' failed quality checks: {reasons}.", "courseWrapperQualityReport.failedProfiles"))

    return _workflow_result(
        stage="course_wrapper_generation",
        contract_version=COURSE_WRAPPER_GENERATION_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "clusterCount": plan.get("clusterCount") or 0,
            "courseCount": len(courses),
            "wrapperCourseCount": len(wrappers),
            "linkedExistingCourseCount": len(linked_courses),
            "failedWrapperQualityCount": quality_report.get("failedCourseCount") or 0,
            "sourceRequestCount": quality_report.get("sourceRequestCount") or 0,
            "activeGenerationPlanCount": quality_report.get("activeGenerationPlanCount") or 0,
        },
        artifacts={
            "courseScaffoldPlan": plan,
            "courses": courses,
            "wrapperCourses": wrappers,
            "courseWrapperQualityReport": quality_report,
        },
    )


def run_course_module_outline_workflow(
    *,
    prompt: str = "",
    source_packet: dict[str, Any] | None = None,
    desired_module_count: int = 4,
    module_count_is_limit: bool = False,
    sections_per_module: int = 2,
    outline: dict[str, Any] | None = None,
    course_template: dict[str, Any] | None = None,
) -> dict[str, Any]:
    coverage_checklist = (
        course_template.get("courseCoverageChecklist")
        if isinstance(course_template, dict) and isinstance(course_template.get("courseCoverageChecklist"), dict)
        else None
    )
    outline = (
        dict(outline)
        if isinstance(outline, dict)
        else build_outline_from_source_packet(
            prompt=prompt,
            source_packet=source_packet,
            desired_module_count=desired_module_count,
            sections_per_module=sections_per_module,
            include_section_outlines=False,
            coverage_checklist=coverage_checklist,
        )
    )
    modules = _items(outline.get("modules"))
    section_count = sum(len(_items(module.get("sections"))) for module in modules)
    quality_report = build_course_module_outline_quality_report(
        outline,
        source_packet=source_packet,
        desired_module_count=desired_module_count,
        module_count_is_limit=module_count_is_limit,
        sections_per_module=sections_per_module,
        coverage_checklist=coverage_checklist,
    )
    issues: list[dict[str, Any]] = []
    if not modules:
        issues.append(_issue("error", "Module outline generation did not create modules.", "modules"))
    if quality_report.get("contractVersion") != COURSE_MODULE_OUTLINE_QUALITY_REPORT_CONTRACT:
        issues.append(_issue("error", "Module outline quality report has the wrong contract version.", "outlineQualityReport"))
    for reason in _strings(quality_report.get("reasons")):
        issues.append(_issue("error", f"Module outline quality check failed: {reason}.", "outlineQualityReport.reasons"))
    for warning in _strings(quality_report.get("warnings")):
        issues.append(_issue("warning", f"Module outline quality warning: {warning}.", "outlineQualityReport.warnings"))

    return _workflow_result(
        stage="course_module_outline_generation",
        contract_version=COURSE_MODULE_OUTLINE_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "moduleCount": len(modules),
            "sectionOutlineCount": section_count,
            "embeddedSectionOutlineCount": section_count,
            "sourceDocumentCount": outline.get("provenance", {}).get("sourceDocumentCount", 0)
            if isinstance(outline.get("provenance"), dict)
            else 0,
            "outlineQualityStatus": quality_report.get("status"),
            "outlineQualityReasonCount": len(_strings(quality_report.get("reasons"))),
            "sourceMappedModuleCount": quality_report.get("metrics", {}).get("sourceMappedModuleCount", 0)
            if isinstance(quality_report.get("metrics"), dict)
            else 0,
            "sourceMappedSectionCount": quality_report.get("metrics", {}).get("sourceMappedSectionCount", 0)
            if isinstance(quality_report.get("metrics"), dict)
            else 0,
            "requiredCoverageItemCount": quality_report.get("metrics", {}).get("requiredCoverageItemCount", 0)
            if isinstance(quality_report.get("metrics"), dict)
            else 0,
            "moduleAssignedCoverageItemCount": quality_report.get("metrics", {}).get("moduleAssignedCoverageItemCount", 0)
            if isinstance(quality_report.get("metrics"), dict)
            else 0,
        },
        artifacts={"outline": outline, "outlineQualityReport": quality_report},
    )


def run_module_section_plan_workflow(
    module_outline: dict[str, Any],
    *,
    course: dict[str, Any] | None = None,
    fallback_source_ids: list[str] | None = None,
    module_number: int = 1,
    desired_section_count: int | None = None,
) -> dict[str, Any]:
    module_source_ids = _source_ids_from_outline(module_outline, fallback_source_ids or _strings(module_outline.get("sourceIds")))
    has_embedded_sections = bool(_items(module_outline.get("sections")))
    planning_outline = dict(module_outline)
    if desired_section_count is not None and not has_embedded_sections:
        planning_outline["targetSectionCount"] = desired_section_count
    lesson_outlines = _module_lesson_outlines(planning_outline)
    target_count = len(lesson_outlines)
    generated_from_module_outline = not has_embedded_sections
    section_plans: list[dict[str, Any]] = []
    for index, lesson_outline in enumerate(lesson_outlines, start=1):
        title = str(lesson_outline.get("title") or f"Lesson {index}")
        source_ids = _source_ids_from_outline(lesson_outline, module_source_ids)
        coverage_item_ids = _strings(lesson_outline.get("assignedCoverageItemIds") or lesson_outline.get("coverageItemIds"))
        coverage_item_id = str(
            lesson_outline.get("coverageItemId")
            or (coverage_item_ids[0] if coverage_item_ids else "")
        ).strip()
        if coverage_item_id and coverage_item_id not in coverage_item_ids:
            coverage_item_ids = [coverage_item_id, *coverage_item_ids]
        coverage_must_teach = _strings(lesson_outline.get("coverageMustTeach"))
        concept_keywords = (
            _strings(lesson_outline.get("concept_keywords") or lesson_outline.get("conceptKeywords"))
            or coverage_must_teach
        )
        description = str(
            lesson_outline.get("description")
            or f"Planning reference for content generation: fill {title} as a source-backed section."
        )
        section_plans.append(
            {
                "contractVersion": "section-generation-outline-v1",
                "id": str(lesson_outline.get("id") or f"module-{module_number}-section-{index}"),
                "title": title,
                "description": description,
                "role": "lesson",
                "pageType": "learn",
                "sectionType": "lesson",
                "sourceIds": source_ids,
                "conceptKeywords": concept_keywords,
                "learningObjectives": _strings(lesson_outline.get("learning_objectives") or lesson_outline.get("learningObjectives")),
                "planningSource": str(lesson_outline.get("planningSource") or module_outline.get("planningSource") or "module_outline"),
                "assignedCoverageItemIds": coverage_item_ids,
                "coverageItemId": coverage_item_id,
                "coverageMustTeach": coverage_must_teach,
                "instructionalMethods": _strings(lesson_outline.get("instructionalMethods")),
                "capabilityGaps": _items(lesson_outline.get("capabilityGaps")),
            }
        )
    module_budget = module_outline.get("instructionalBudget") if isinstance(module_outline.get("instructionalBudget"), dict) else None
    if module_budget and isinstance(module_budget.get("minutes"), int) and section_plans:
        section_minutes = allocate_instructional_minutes(module_budget["minutes"], section_plans)
        module_budget["sections"] = []
        for section_plan, minutes in zip(section_plans, section_minutes, strict=True):
            section_plan["instructionalBudget"] = {"minutes": minutes, "origin": module_budget.get("origin", "estimated")}
            module_budget["sections"].append({"sectionId": section_plan["id"], **section_plan["instructionalBudget"]})
    issues: list[dict[str, Any]] = []
    if not section_plans:
        issues.append(_issue("error", "Module section planning did not produce lesson section plans.", "sections"))
    title_keys = [str(plan.get("title") or "").strip().lower() for plan in section_plans if str(plan.get("title") or "").strip()]
    if len(title_keys) != len(set(title_keys)):
        issues.append(_issue("error", "Module section planning produced duplicate lesson titles.", "sections[].title"))
    for index, section_plan in enumerate(section_plans, start=1):
        location = f"sectionPlans[{index}]"
        if not str(section_plan.get("title") or "").strip():
            issues.append(_issue("error", "Section plan is missing a title.", f"{location}.title"))
        if not str(section_plan.get("description") or "").strip():
            issues.append(_issue("warning", "Section plan has no planning description.", f"{location}.description"))
        if not _strings(section_plan.get("learningObjectives")):
            issues.append(_issue("error", "Section plan is missing learning objectives.", f"{location}.learningObjectives"))
        if not _strings(section_plan.get("conceptKeywords")):
            issues.append(_issue("error", "Section plan is missing concept keywords.", f"{location}.conceptKeywords"))
        if module_source_ids and not _strings(section_plan.get("sourceIds")):
            issues.append(_issue("error", "Section plan is missing source IDs.", f"{location}.sourceIds"))
    planned_sections = [
        _with_generation_outline_metadata(
            {
                "id": str(section_plan.get("id") or f"module-{module_number}-section-{index}"),
                "title": str(section_plan.get("title") or f"Lesson {index}"),
                "description": str(section_plan.get("description") or ""),
                "pageType": str(section_plan.get("pageType") or "learn"),
                "sectionType": str(section_plan.get("sectionType") or "lesson"),
                "sourceIds": [],
                "content": [],
                "assignedCoverageItemIds": _strings(section_plan.get("assignedCoverageItemIds")),
                "coverageItemId": str(section_plan.get("coverageItemId") or ""),
                "coverageMustTeach": _strings(section_plan.get("coverageMustTeach")),
            },
            module_outline=module_outline,
            section_outline={
                "id": section_plan.get("id"),
                "title": section_plan.get("title"),
                "description": section_plan.get("description"),
                "conceptKeywords": section_plan.get("conceptKeywords"),
                "learningObjectives": section_plan.get("learningObjectives"),
                "planningSource": section_plan.get("planningSource"),
                "assignedCoverageItemIds": section_plan.get("assignedCoverageItemIds"),
                "coverageItemId": section_plan.get("coverageItemId"),
                "coverageMustTeach": section_plan.get("coverageMustTeach"),
            },
            source_ids=_strings(section_plan.get("sourceIds")),
            role=str(section_plan.get("role") or "lesson"),
        )
        for index, section_plan in enumerate(section_plans, start=1)
    ]
    for planned_section, section_plan in zip(planned_sections, section_plans):
        metadata = planned_section.get("metadata") if isinstance(planned_section.get("metadata"), dict) else {}
        generation_outline = (
            metadata.get("generationOutline")
            if isinstance(metadata.get("generationOutline"), dict)
            else {}
        )
        planned_source_ids = _strings(section_plan.get("sourceIds"))
        source_needs = [
            f"Add or confirm sources that support learner-facing content for {concept}."
            for concept in _strings(section_plan.get("conceptKeywords"))[:6]
        ]
        generation_outline.update(
            {
                "plannedLearningOutcome": (
                    _strings(section_plan.get("learningObjectives"))[0]
                    if _strings(section_plan.get("learningObjectives"))
                    else ""
                ),
                "candidateSourceIds": planned_source_ids,
                "instructionalMethods": section_plan.get("instructionalMethods", []),
                "instructionalBudget": section_plan.get("instructionalBudget"),
                "capabilityGaps": section_plan.get("capabilityGaps", []),
                "assignedCoverageItemIds": _strings(section_plan.get("assignedCoverageItemIds")),
                "coverageItemId": str(section_plan.get("coverageItemId") or ""),
                "coverageMustTeach": _strings(section_plan.get("coverageMustTeach")),
                "sourceNeeds": source_needs,
                "contentStatus": "planned_empty",
                "nextWorkflow": "section_fill",
                "rebuildScopes": ["section_plan", "section_content"],
            }
        )
        metadata["generationOutline"] = generation_outline
        planned_section["metadata"] = metadata
    planned_module = {
        **module_outline,
        "sections": planned_sections,
        "sectionPlanningStatus": "planned_empty_sections",
    }
    course_row = dict(course) if isinstance(course, dict) else {}
    course_modules = _items(course_row.get("modules"))
    planned_course_modules: list[dict[str, Any]] = []
    matched_module = False
    planned_module_id = str(planned_module.get("id") or "")
    for index, module in enumerate(course_modules, start=1):
        module_id = str(module.get("id") or "")
        if (planned_module_id and module_id == planned_module_id) or (not planned_module_id and index == module_number):
            planned_course_modules.append(planned_module)
            matched_module = True
        else:
            planned_course_modules.append(module)
    if not matched_module:
        planned_course_modules.append(planned_module)
    planned_course = {**course_row, "modules": planned_course_modules}

    return _workflow_result(
        stage="module_section_plan_generation",
        contract_version=MODULE_SECTION_PLAN_CONTRACT,
        status=_status_from_issues(issues),
        issues=issues,
        metrics={
            "sectionPlanCount": len(section_plans),
            "targetSectionCount": target_count,
            "sourceIdCount": len(module_source_ids),
            "generatedFromModuleOutline": generated_from_module_outline,
            "plannedSectionCount": len(planned_sections),
        },
        artifacts={
            "moduleOutline": module_outline,
            "sectionPlans": section_plans,
            "plannedSections": planned_sections,
            "plannedModule": planned_module,
            "plannedCourse": planned_course,
        },
    )
