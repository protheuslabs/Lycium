from __future__ import annotations

import re
from typing import Any

from app.course_build_task_reports import build_course_build_task_report, build_program_course_shell_readiness_report
from app.curriculum_assembly_policy import (
    cluster_generation_threshold_report,
    curriculum_assembly_threshold_policy,
    program_generation_threshold_report,
)
from app.program_course_shell_actions import build_program_course_shell_action_plan
from app.program_source_acquisition import build_program_source_acquisition_plan

from app.program_course_scaffold_items import (
    COURSE_WRAPPER_QUALITY_REPORT_CONTRACT,
    _items,
    _slugify,
    _tokens,
    _strings,
    _content_text,
    _overlap_ratio,
    _requirement_terms,
    _known_course_index,
    _course_fit_evidence,
    _unique_known_course_candidates,
    _best_known_course_match,
    _requirement_course_ids,
    _course_build_task,
    _course_wrapper,
    _active_generation_plan,
    _source_request_for_requirement,
    _requirement_description,
    _course_kind_summary,
)




def _contains_materialized_content_payload(value: Any) -> bool:
    if isinstance(value, dict):
        if any(key in value for key in ("modules", "sections", "content")):
            return True
        return any(_contains_materialized_content_payload(child) for child in value.values())
    if isinstance(value, list):
        return any(_contains_materialized_content_payload(item) for item in value)
    return False


def _course_wrapper_quality_profile(course: dict[str, Any]) -> dict[str, Any]:
    action = str(course.get("action") or "")
    creates_wrapper = action == "create_empty_course"
    links_existing = action == "link_existing_course"
    course_id = str(course.get("courseId") or "")
    title = str(course.get("title") or "")
    source_request = course.get("sourceRequest") if isinstance(course.get("sourceRequest"), dict) else {}
    course_wrapper = course.get("courseWrapper") if isinstance(course.get("courseWrapper"), dict) else {}
    active_plan = course.get("activeGenerationPlan") if isinstance(course.get("activeGenerationPlan"), dict) else {}
    build_task = course.get("courseBuildTask") if isinstance(course.get("courseBuildTask"), dict) else {}
    fit_evidence = course.get("courseFitEvidence") if isinstance(course.get("courseFitEvidence"), dict) else {}
    required_inputs = _strings(build_task.get("requiredInputs"))
    reasons: list[str] = []

    if not course_id:
        reasons.append("missing_course_id")
    if not title:
        reasons.append("missing_title")
    if not str(course.get("clusterId") or "").strip():
        reasons.append("missing_cluster_id")
    if not str(course.get("requirementId") or "").strip():
        reasons.append("missing_requirement_id")
    if _contains_materialized_content_payload({key: value for key, value in course.items() if key not in {"courseWrapper", "activeGenerationPlan", "courseBuildTask"}}):
        reasons.append("materialized_content_payload_present")

    if creates_wrapper:
        if source_request.get("contractVersion") != "course-source-request-v1":
            reasons.append("missing_source_request")
        if not _strings(source_request.get("requiredConcepts")):
            reasons.append("source_request_missing_required_concepts")
        if not _strings(source_request.get("suggestedQueries")):
            reasons.append("source_request_missing_suggested_queries")
        if not isinstance(source_request.get("minimumConceptCoverageRatio"), (int, float)):
            reasons.append("source_request_missing_concept_coverage_policy")

        if course_wrapper.get("contractVersion") != "course-wrapper-v1":
            reasons.append("missing_course_wrapper")
        if course_wrapper.get("status") != "wrapper":
            reasons.append("course_wrapper_status_invalid")
        prompt = str(course_wrapper.get("generationPrompt") or "")
        if "source packet" not in prompt.lower():
            reasons.append("generation_prompt_missing_source_packet")
        if "editor-native" not in prompt.lower():
            reasons.append("generation_prompt_missing_editor_native_instruction")
        if course_wrapper.get("learnerPlaceholderText") != "Section not yet generated":
            reasons.append("placeholder_text_policy_missing")
        if course_wrapper.get("generationMode") != "active_generation":
            reasons.append("course_wrapper_generation_mode_invalid")
        if not _strings(course_wrapper.get("requiredConcepts")):
            reasons.append("course_wrapper_missing_required_concepts")
        if _contains_materialized_content_payload(course_wrapper):
            reasons.append("course_wrapper_contains_materialized_content")

        if active_plan.get("contractVersion") != "active-course-generation-plan-v1":
            reasons.append("missing_active_generation_plan")
        if active_plan.get("status") != "needs_sources":
            reasons.append("active_generation_plan_status_invalid")
        if active_plan.get("mode") != "on_demand_module_batches":
            reasons.append("active_generation_plan_mode_invalid")
        if not _items(active_plan.get("plannedModules")):
            reasons.append("active_generation_plan_missing_modules")
        if not _items(active_plan.get("batches")):
            reasons.append("active_generation_plan_missing_batches")

        if build_task.get("contractVersion") != "course-build-task-v1":
            reasons.append("missing_course_build_task")
        if build_task.get("status") != "source_gathering":
            reasons.append("course_build_task_status_invalid")
        if build_task.get("currentStage") != "source_gathering":
            reasons.append("course_build_task_stage_invalid")
        if build_task.get("nextAction") != "attach_source_packet":
            reasons.append("course_build_task_next_action_invalid")
        if "source_packet" not in required_inputs or "concept_source_coverage" not in required_inputs:
            reasons.append("course_build_task_required_inputs_invalid")
    elif links_existing:
        if source_request or course_wrapper or active_plan:
            reasons.append("linked_existing_course_has_wrapper_payload")
        if fit_evidence.get("contractVersion") != "course-fit-evidence-v1" or fit_evidence.get("status") != "accepted":
            reasons.append("linked_existing_course_missing_accepted_fit_evidence")
        if build_task.get("status") != "linked_existing_course":
            reasons.append("linked_existing_course_build_task_invalid")
    else:
        reasons.append("unknown_course_wrapper_action")

    return {
        "contractVersion": "course-wrapper-quality-profile-v1",
        "courseId": course_id,
        "title": title,
        "clusterId": str(course.get("clusterId") or ""),
        "requirementId": str(course.get("requirementId") or ""),
        "action": action,
        "status": "passed" if not reasons else "failed",
        "passed": not reasons,
        "reasons": sorted(set(reasons)),
        "sourceRequestReady": bool(source_request.get("contractVersion") == "course-source-request-v1" and _strings(source_request.get("requiredConcepts"))),
        "activeGenerationPlanReady": bool(active_plan.get("contractVersion") == "active-course-generation-plan-v1" and _items(active_plan.get("plannedModules"))),
        "courseBuildTaskReady": bool(build_task.get("contractVersion") == "course-build-task-v1"),
        "materializesContent": _contains_materialized_content_payload(course),
    }


def build_course_wrapper_quality_report(course_rows: list[dict[str, Any]]) -> dict[str, Any]:
    courses = _items(course_rows)
    profiles = [_course_wrapper_quality_profile(course) for course in courses]
    failed = [profile for profile in profiles if not profile["passed"]]
    wrappers = [course for course in courses if course.get("action") == "create_empty_course"]
    linked = [course for course in courses if course.get("action") == "link_existing_course"]
    return {
        "contractVersion": COURSE_WRAPPER_QUALITY_REPORT_CONTRACT,
        "status": "passed" if not failed else "failed",
        "passed": not failed,
        "courseCount": len(courses),
        "wrapperCourseCount": len(wrappers),
        "linkedExistingCourseCount": len(linked),
        "failedCourseCount": len(failed),
        "sourceRequestCount": sum(1 for course in courses if isinstance(course.get("sourceRequest"), dict)),
        "activeGenerationPlanCount": sum(1 for course in courses if isinstance(course.get("activeGenerationPlan"), dict)),
        "courseBuildTaskCount": sum(1 for course in courses if isinstance(course.get("courseBuildTask"), dict)),
        "materializedContentCourseCount": sum(1 for profile in profiles if profile["materializesContent"]),
        "profiles": profiles,
        "failedProfiles": failed,
        "policy": {
            "wrapperStatus": "wrapper",
            "placeholderText": "Section not yet generated",
            "nextWorkflow": "active-course-generation-plan-v1",
            "requiresSourcePacketBeforeOutline": True,
            "materializesLearnerContent": False,
        },
    }


def build_course_scaffold_plan(
    groups: list[dict[str, Any]],
    known_course_ids: set[str] | None = None,
    known_courses: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    known_index = _known_course_index(known_course_ids, known_courses)
    clusters: list[dict[str, Any]] = []
    cluster_course_kinds: dict[str, list[dict[str, Any]]] = {}
    courses: list[dict[str, Any]] = []
    prior_group_course_ids: list[str] = []

    def course_action(course_id: str, title: str, group: dict[str, Any], requirement: dict[str, Any]) -> dict[str, Any]:
        existing, fit_evidence = _best_known_course_match(
            course_id=course_id,
            title=title,
            group=group,
            requirement=requirement,
            known_index=known_index,
        )
        if existing and fit_evidence and fit_evidence["fitScore"] >= 0.7:
            return {
                "action": "link_existing_course",
                "status": "existing_course_available",
                "existingCourseId": str(existing.get("courseId") or course_id),
                "courseFitEvidence": fit_evidence,
            }
        if fit_evidence:
            return {"action": "create_empty_course", "status": "needs_course_buildout", "courseFitEvidence": fit_evidence}
        return {"action": "create_empty_course", "status": "needs_course_buildout", "courseFitEvidence": None}

    def visit(requirement: dict[str, Any], group: dict[str, Any], prerequisite_course_ids: list[str]) -> None:
        requirement_type = requirement.get("type")
        if requirement_type == "complete_course":
            course_id = str(requirement.get("courseId") or "")
            title = str(requirement.get("title") or course_id)
            action = course_action(course_id, title, group, requirement)
            importance = str(requirement.get("importance") or "required")
            prerequisite_ids = list(prerequisite_course_ids)
            source_request = _source_request_for_requirement(
                goal_title=str(group.get("title") or group.get("displayName") or title),
                requirement=requirement,
                course_id=course_id,
                title=title,
            )
            course_build_task = _course_build_task(
                course_id=course_id,
                title=title,
                action=action["action"],
                status=action["status"],
                prerequisite_course_ids=prerequisite_ids,
                importance=importance,
            )
            cluster_course_kinds.setdefault(str(group.get("id") or ""), []).append(
                _course_kind_summary(
                    course_id=course_id,
                    title=title,
                    requirement=requirement,
                    action=action,
                    source_request=source_request,
                    course_build_task=course_build_task,
                    prerequisite_course_ids=prerequisite_ids,
                    importance=importance,
                )
            )
            courses.append({
                "clusterId": group["id"],
                "requirementId": requirement["id"],
                "courseId": course_id,
                "title": title,
                "description": _requirement_description(requirement, title),
                **action,
                "estimatedHours": requirement.get("estimatedHours"),
                "importance": importance,
                "prerequisiteCourseIds": prerequisite_ids,
                "sourceRequest": source_request if action["action"] == "create_empty_course" else None,
                "courseWrapper": _course_wrapper(
                    course_id=course_id,
                    title=title,
                    group=group,
                    requirement=requirement,
                    source_request=source_request,
                ) if action["action"] == "create_empty_course" else None,
                "activeGenerationPlan": _active_generation_plan(
                    course_id=course_id,
                    title=title,
                    source_request=source_request,
                    status=action["status"],
                ) if action["action"] == "create_empty_course" else None,
                "courseBuildTask": course_build_task,
            })
        elif requirement_type == "requirement_set":
            for nested in _items(requirement.get("requirements")):
                visit(nested, group, prerequisite_course_ids)
        elif requirement_type == "complete_n_of_courses":
            for course_id in requirement.get("courseIds") or []:
                if isinstance(course_id, str) and course_id:
                    action = course_action(course_id, course_id, group, requirement)
                    importance = str(requirement.get("importance") or "required")
                    prerequisite_ids = list(prerequisite_course_ids)
                    source_request = _source_request_for_requirement(
                        goal_title=str(group.get("title") or group.get("displayName") or course_id),
                        requirement=requirement,
                        course_id=course_id,
                        title=course_id,
                    )
                    course_build_task = _course_build_task(
                        course_id=course_id,
                        title=course_id,
                        action=action["action"],
                        status=action["status"],
                        prerequisite_course_ids=prerequisite_ids,
                        importance=importance,
                    )
                    cluster_course_kinds.setdefault(str(group.get("id") or ""), []).append(
                        _course_kind_summary(
                            course_id=course_id,
                            title=course_id,
                            requirement=requirement,
                            action=action,
                            source_request=source_request,
                            course_build_task=course_build_task,
                            prerequisite_course_ids=prerequisite_ids,
                            importance=importance,
                        )
                    )
                    courses.append({
                        "clusterId": group["id"],
                        "requirementId": requirement["id"],
                        "courseId": course_id,
                        "title": course_id,
                        "description": _requirement_description(requirement, course_id),
                        **action,
                        "estimatedHours": requirement.get("estimatedHours"),
                        "importance": importance,
                        "prerequisiteCourseIds": prerequisite_ids,
                        "sourceRequest": source_request if action["action"] == "create_empty_course" else None,
                        "courseWrapper": _course_wrapper(
                            course_id=course_id,
                            title=course_id,
                            group=group,
                            requirement=requirement,
                            source_request=source_request,
                        ) if action["action"] == "create_empty_course" else None,
                        "activeGenerationPlan": _active_generation_plan(
                            course_id=course_id,
                            title=course_id,
                            source_request=source_request,
                            status=action["status"],
                        ) if action["action"] == "create_empty_course" else None,
                        "courseBuildTask": course_build_task,
                    })

    for group in groups:
        group_requirements = _items(group.get("requirements"))
        prerequisite_course_ids = list(prior_group_course_ids)
        cluster_id = str(group["id"])
        course_kinds = cluster_course_kinds.setdefault(cluster_id, [])
        cluster_row = {
            "clusterId": cluster_id,
            "title": str(group.get("displayName") or group.get("title") or group["id"]),
            "description": str(group.get("description") or group.get("purpose") or ""),
            "action": "create_cluster",
            "workflow": {
                "contractVersion": "cluster-generation-workflow-v1",
                "status": "planned",
                "courseFitPolicy": "inspect_existing_course_titles_modules_sections_and_concepts_before_linking",
                "missingCoursePolicy": "create_course_wrappers_not_full_courses",
            },
            "locked": False,
            "estimatedHours": group.get("estimatedHours"),
            "prerequisiteCourseIds": prerequisite_course_ids,
            "courseKinds": course_kinds,
        }
        clusters.append(cluster_row)
        for requirement in group_requirements:
            visit(requirement, group, prerequisite_course_ids)
        cluster_row["courseKindCount"] = len(course_kinds)
        cluster_row["assemblyReadiness"] = cluster_generation_threshold_report(len(course_kinds))
        group_course_ids = _requirement_course_ids(group_requirements)
        if group_course_ids:
            prior_group_course_ids = group_course_ids
    program_candidate_cluster_count = sum(1 for cluster in clusters if cluster.get("courseKinds"))
    course_wrapper_quality_report = build_course_wrapper_quality_report(courses)

    return {
        "version": "program-course-scaffold-plan-v1",
        "workflowContracts": {
            "programBrief": "program-brief-workflow-v1",
            "programGeneration": "program-generation-workflow-v1",
            "clusterGeneration": "cluster-generation-workflow-v1",
            "courseWrapperGeneration": "course-wrapper-v1",
            "activeCourseGeneration": "active-course-generation-plan-v1",
        },
        "generationPolicy": {
            "mode": "active_generation",
            "courseMaterialization": "create_wrappers_first",
            "contentMaterialization": "generate_modules_on_demand_in_batches",
            "defaultModuleBatchSize": 2,
            "placeholderText": "Section not yet generated",
            "assemblyThresholds": curriculum_assembly_threshold_policy()["thresholds"],
        },
        "clusterCount": len(clusters),
        "courseCount": len(courses),
        "activeGenerationCourseCount": sum(1 for course in courses if isinstance(course.get("activeGenerationPlan"), dict)),
        "programAssemblyReadiness": program_generation_threshold_report(program_candidate_cluster_count),
        "clusters": clusters,
        "courses": courses,
        "courseWrapperQualityReport": course_wrapper_quality_report,
        "courseBuildTaskReport": build_course_build_task_report(courses),
        "courseShellReadinessReport": build_program_course_shell_readiness_report(
            clusters=clusters,
            courses=courses,
        ),
        "courseShellActionPlan": build_program_course_shell_action_plan(
            clusters=clusters,
            courses=courses,
        ),
        "sourceAcquisitionPlan": build_program_source_acquisition_plan(
            clusters=clusters,
            courses=courses,
        ),
    }


def apply_existing_course_links(
    groups: list[dict[str, Any]],
    scaffold_plan: dict[str, Any],
) -> int:
    link_targets = {
        str(course.get("courseId")): str(course.get("existingCourseId"))
        for course in _items(scaffold_plan.get("courses"))
        if course.get("action") == "link_existing_course"
        and course.get("courseId")
        and course.get("existingCourseId")
    }
    if not link_targets:
        return 0

    linked_count = 0

    def visit(requirement: dict[str, Any]) -> None:
        nonlocal linked_count
        requirement_type = requirement.get("type")
        if requirement_type == "complete_course":
            course_id = str(requirement.get("courseId") or "")
            existing_course_id = link_targets.get(course_id)
            if existing_course_id:
                requirement["generatedCourseId"] = course_id
                requirement["linkedExistingCourseId"] = existing_course_id
                requirement["courseId"] = existing_course_id
                linked_count += 1
        elif requirement_type == "complete_n_of_courses":
            next_course_ids: list[str] = []
            for course_id in requirement.get("courseIds") or []:
                if not isinstance(course_id, str):
                    continue
                existing_course_id = link_targets.get(course_id)
                next_course_ids.append(existing_course_id or course_id)
                if existing_course_id:
                    linked_count += 1
            requirement["courseIds"] = next_course_ids
        elif requirement_type == "requirement_set":
            for nested in _items(requirement.get("requirements")):
                visit(nested)

    for group in groups:
        for requirement in _items(group.get("requirements")):
            visit(requirement)

    return linked_count
