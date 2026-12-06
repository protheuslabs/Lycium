from __future__ import annotations

import hashlib
import json
import re

from app.config import SETTINGS
from app.course_agent_assembly import (
    _coerce_generated_section,
    _coerce_media_block,
    _insert_media_block,
    _model_json,
    _module_lesson_outlines,
    _partial_course_from_stages,
    _source_ids_from_outline,
)
from app.course_agent_assessment_prompting import _prior_assignment_summaries, _staged_summary_messages
from app.course_agent_lesson_prompting import _staged_media_messages
from app.course_agent_source_context import compact_source_context_for_stage
from app.course_agent_types import CourseAgentError
from app.educational_artifact_authoring import ArtifactAuthoringRequest, generate_educational_artifact
from app.course_agent_assessment_prompting import _instructional_artifacts_from_sections

DEFAULT_MODULE_PARALLELISM = 2


def _string_list(value: object) -> list[str]:
    return [str(item) for item in value if str(item).strip()] if isinstance(value, list) else []


def _assessment_document_for_course_section(section: dict, *, plan: dict, module_id: str, module_title: str) -> dict | None:
    """Accept a directly authored Assessment V1 document, with the legacy quiz packager as fallback."""
    authored = section.get("assessmentDocument")
    if isinstance(authored, dict):
        authored_tasks = authored.get("tasks") if isinstance(authored.get("tasks"), list) else []
        authored_types = {task.get("type") for task in authored_tasks if isinstance(task, dict)}
        metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
        composition = metadata.get("assessmentComposition") if isinstance(metadata.get("assessmentComposition"), dict) else {}
        may_split = len(authored_types) > 1 and composition.get("mode") != "integrated"
        error = None if may_split else _validate_generated_assessment_document(authored)
        if error:
            raise ValueError(error)
        assessment = dict(authored)
        course_identity = str(plan.get("id") or plan.get("courseId") or plan.get("title") or "course")
        identity_material = json.dumps([course_identity, str(module_id)], ensure_ascii=False, separators=(",", ":"))
        assessment["id"] = "assessment-" + hashlib.sha256(identity_material.encode("utf-8")).hexdigest()[:32]
        assessment["revision"] = 1
        return assessment
    blocks = [item for item in section.get("content", []) if isinstance(item, dict) and item.get("type") == "quiz"]
    tasks = []
    for index, block in enumerate(blocks, start=1):
        questions = block.get("questions", block.get("questionBank", block.get("question_bank")))
        if not isinstance(questions, list) or not questions:
            continue
        quiz_data = {key: value for key, value in block.items() if key not in {"type", "title", "instructions", "questions", "questionBank", "question_bank", "bank", "sourceIds"}}
        quiz_data["questions"] = questions
        tasks.append({
            "id": f"quiz-{index}",
            "type": "quiz",
            "title": str(block.get("title") or f"Knowledge check {index}"),
            "instructions": str(block.get("instructions") or "Answer each question using the methods practiced in this module."),
            "data": quiz_data,
        })
    if not tasks:
        return None
    course_identity = str(plan.get("id") or plan.get("courseId") or plan.get("title") or "course")
    identity_material = json.dumps([course_identity, str(module_id)], ensure_ascii=False, separators=(",", ":"))
    identity = hashlib.sha256(identity_material.encode("utf-8")).hexdigest()[:32]
    return {
        "format": "lycium-assessment",
        "version": 1,
        "id": f"assessment-{identity}",
        "revision": 1,
        "title": f"Apply: {module_title}",
        "description": f"Assessment based on the instructional material and practice in {module_title}.",
        "grading": "graded",
        "passingScore": 70,
        "completionPolicy": "all_tasks",
        "tasks": tasks,
    }


def _validate_generated_assessment_document(value: dict) -> str | None:
    if len(json.dumps(value, ensure_ascii=False).encode("utf-8")) > 1_000_000:
        return "Generated Assessment exceeds the 1 MB artifact limit."
    if value.get("format") != "lycium-assessment" or value.get("version") != 1 or not isinstance(value.get("title"), str):
        return "Generated Assessment must use the Lycium Assessment V1 document contract."
    if not isinstance(value.get("id"), str) or not value["id"].strip() or not isinstance(value.get("revision"), int) or value["revision"] < 1:
        return "Generated Assessment requires a stable document identity and positive revision."
    if value.get("grading") not in {"graded", "ungraded"} or value.get("completionPolicy") != "all_tasks":
        return "Generated Assessment has an unsupported grading or completion policy."
    tasks = value.get("tasks")
    if not isinstance(tasks, list) or not 1 <= len(tasks) <= 100:
        return "Generated Assessment must contain 1–100 tasks."
    supported = {"quiz", "atom", "response", "reader", "video"}
    for index, task in enumerate(tasks, start=1):
        if not isinstance(task, dict) or task.get("type") not in supported:
            return f"Generated Assessment task {index} uses an unsupported task type."
        if not all(isinstance(task.get(key), str) and task[key].strip() for key in ("id", "title", "instructions")):
            return f"Generated Assessment task {index} is missing an id, title, or instructions."
        if task["type"] == "quiz" and not isinstance(task.get("data"), dict):
            return f"Generated Assessment quiz task {index} requires a quiz payload."
        if task["type"] == "atom" and (not isinstance(task.get("initialDocument"), dict) or not isinstance(task.get("requirements"), dict)):
            return f"Generated Assessment Atom Studio task {index} requires an initial document and deterministic requirements."
        if task["type"] == "response" and not (isinstance(task.get("prompt"), str) and task["prompt"].strip()):
            return f"Generated Assessment response task {index} requires a prompt."
        if task["type"] in {"response", "reader", "video"} and value.get("grading") != "ungraded":
            return "Written responses, reading, and video tasks must remain ungraded until an implemented grader supports them."
        if task["type"] in {"reader", "video"} and not isinstance(task.get("reference"), dict):
            return f"Generated Assessment {task['type']} task {index} requires a resource reference."
    return None


def _course_assessment_reference(section: dict, *, plan: dict, module_id: str, module_title: str) -> list[dict]:
    assessment = _assessment_document_for_course_section(section, plan=plan, module_id=module_id, module_title=module_title)
    if assessment is None:
        return [section]

    tasks = assessment["tasks"]
    task_types = list(dict.fromkeys(task["type"] for task in tasks))
    metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
    composition = metadata.get("assessmentComposition") if isinstance(metadata.get("assessmentComposition"), dict) else {}
    integrated = composition.get("mode") == "integrated" and isinstance(composition.get("rationale"), str) and len(composition["rationale"].strip()) >= 30
    groups = [tasks] if len(task_types) <= 1 or integrated else [[task for task in tasks if task["type"] == task_type] for task_type in task_types]
    labels = {"reader": "Assigned reading", "atom": "Practical", "response": "Written assignment", "quiz": "Knowledge check", "video": "Assigned video"}
    sections = []
    for group in groups:
        task_type = group[0]["type"]
        activity_label = labels.get(task_type, "Assignment")
        group_document = {**assessment, "tasks": group}
        if task_type in {"reader", "video", "response"}:
            group_document["grading"] = "ungraded"
            group_document.pop("passingScore", None)
        error = _validate_generated_assessment_document(group_document)
        if error:
            raise ValueError(error)
        is_split = len(groups) > 1
        section_id = f"{section.get('id') or module_id}-{task_type}" if is_split else str(section.get("id") or f"{module_id}-apply")
        section_title = f"{activity_label} — {module_title}" if is_split else str(section.get("title") or assessment["title"])
        group_document["title"] = section_title
        if is_split:
            group_document["description"] = f"{activity_label} activity for {module_title}. {str(assessment.get('description') or '').strip()}".strip()
        course_identity = str(plan.get("id") or plan.get("courseId") or plan.get("title") or "course")
        identity_material = json.dumps([course_identity, str(module_id), section_id], ensure_ascii=False, separators=(",", ":"))
        group_document["id"] = "assessment-" + hashlib.sha256(identity_material.encode("utf-8")).hexdigest()[:32]
        group_document["revision"] = 1
        activity = {
            "type": "assessmentActivity",
            "title": section_title,
            "assessmentRef": group_document["id"],
            "assessmentVersion": group_document["revision"],
            # The publisher persists this working snapshot as its own immutable revision.
            "assessmentDocument": group_document,
        }
        sections.append({
            **section,
            "id": section_id,
            "title": section_title,
            "sectionType": "assessment" if group_document["grading"] == "graded" else "assignment",
            "metadata": {
                **metadata,
                **({} if not is_split else {"assessmentComposition": {"mode": "single-activity", "activityType": task_type}}),
            },
            "content": [activity],
        })
    return sections


def _with_generation_outline_metadata(
    section: dict,
    *,
    module_outline: dict,
    section_outline: dict | None,
    source_ids: list[str],
    role: str,
) -> dict:
    existing_metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
    section_outline = section_outline if isinstance(section_outline, dict) else {}
    generation_outline = {
        "contractVersion": "section-generation-outline-v1",
        "role": role,
        "planningSource": str(section_outline.get("planningSource") or module_outline.get("planningSource") or "model_plan"),
        "moduleOutlineId": str(module_outline.get("id") or ""),
        "moduleOutlineTitle": str(module_outline.get("title") or ""),
        "sectionOutlineId": str(section_outline.get("id") or ""),
        "sectionOutlineTitle": str(section_outline.get("title") or ""),
        "plannedDescription": str(section_outline.get("description") or ""),
        "plannedConceptKeywords": _string_list(
            section_outline.get("concept_keywords") or section_outline.get("conceptKeywords")
        ),
        "plannedLearningObjectives": _string_list(
            section_outline.get("learning_objectives") or section_outline.get("learningObjectives")
        ),
        "plannedSourceIds": list(source_ids),
    }
    assigned_coverage_item_ids = _string_list(
        section_outline.get("assignedCoverageItemIds") or section_outline.get("coverageItemIds")
    )
    coverage_item_id = str(
        section_outline.get("coverageItemId")
        or (assigned_coverage_item_ids[0] if assigned_coverage_item_ids else "")
    ).strip()
    if coverage_item_id and coverage_item_id not in assigned_coverage_item_ids:
        assigned_coverage_item_ids = [coverage_item_id, *assigned_coverage_item_ids]
    coverage_must_teach = _string_list(section_outline.get("coverageMustTeach"))
    if assigned_coverage_item_ids:
        generation_outline["assignedCoverageItemIds"] = assigned_coverage_item_ids
    if coverage_item_id:
        generation_outline["coverageItemId"] = coverage_item_id
    if coverage_must_teach:
        generation_outline["coverageMustTeach"] = coverage_must_teach
    return {
        **section,
        "metadata": {
            **existing_metadata,
            "generationOutline": generation_outline,
        },
    }


def _plan_timeout_seconds(desired_module_count: int) -> float:
    scaled_timeout = 180 + (max(1, desired_module_count) * 25)
    return max(SETTINGS.agent_timeout_seconds, min(720, scaled_timeout))


def _bounded_timeout_seconds(timeout_seconds: float, max_stage_timeout_seconds: float | None = None) -> float:
    if max_stage_timeout_seconds is None:
        return timeout_seconds
    return max(1.0, min(timeout_seconds, float(max_stage_timeout_seconds)))


def _infer_pacing_label(plan: dict) -> str:
    explicit = str(plan.get("pacingLabel") or "").strip()
    if explicit in {"Module", "Week"}:
        return explicit
    modules = plan.get("modules") if isinstance(plan.get("modules"), list) else []
    titles = [str(module.get("title") or "") for module in modules if isinstance(module, dict)]
    if any(title.startswith("Week ") for title in titles):
        return "Week"
    return "Module"


def _normalize_summary_for_pacing(summary_section: dict, pacing_label: str) -> dict:
    expected_title = f"{pacing_label} concepts"
    content = summary_section.get("content")
    if isinstance(content, list):
        has_concepts = False
        has_summary_heading = False
        first_concept_index: int | None = None

        for index, block in enumerate(content):
            if not isinstance(block, dict):
                continue
            block_type = block.get("type")
            if block_type in {"conceptCard", "concept_card", "conceptCards", "concept_cards"}:
                has_concepts = True
                if first_concept_index is None:
                    first_concept_index = index
            if block_type == "heading" and str(block.get("title") or "").strip() in {
                "Module concepts",
                "Week concepts",
                "Concepts introduced",
                expected_title,
            }:
                block["title"] = expected_title
                has_summary_heading = True
            if block_type in {"conceptCards", "concept_cards"}:
                block["title"] = expected_title
        if has_concepts and not has_summary_heading:
            insert_index = first_concept_index if first_concept_index is not None else 0
            content.insert(insert_index, {"type": "heading", "title": expected_title})
    return summary_section


def _resume_modules_from_course(resume_course: dict | None, desired_module_count: int) -> list[dict]:
    if not isinstance(resume_course, dict):
        return []
    modules = resume_course.get("modules")
    if not isinstance(modules, list):
        return []
    resumable_modules: list[dict] = []
    for module in modules[:desired_module_count]:
        if not isinstance(module, dict) or not _module_has_filled_content(module):
            break
        resumable_modules.append(module)
    return resumable_modules


def _module_has_filled_content(module: dict) -> bool:
    sections = module.get("sections")
    if not isinstance(sections, list):
        return False
    return any(
        isinstance(section, dict)
        and isinstance(section.get("content"), list)
        and len(section["content"]) > 0
        for section in sections
    )


def _resume_trace(value: dict | None) -> dict:
    return value if isinstance(value, dict) else {}


def _failure_trace_context(exc: CourseAgentError) -> dict:
    trace = getattr(exc, "trace", {})
    if not isinstance(trace, dict):
        return {}
    return {key: value for key, value in trace.items() if key not in {"stages", "partial_course"}}


def _source_context_stats(source_context: dict | None) -> dict:
    if not isinstance(source_context, dict):
        return {"sourceContextSourceCount": 0, "sourceContextCharCount": 0}
    sources = source_context.get("sources") if isinstance(source_context.get("sources"), list) else []
    return {
        "sourceContextSourceCount": len(sources),
        "sourceContextCharCount": sum(len(str(source.get("excerpt") or "")) for source in sources if isinstance(source, dict)),
    }


def _strip_source_ids(value: object) -> object:
    if isinstance(value, dict):
        return {key: _strip_source_ids(child) for key, child in value.items() if key != "sourceIds"}
    if isinstance(value, list):
        return [_strip_source_ids(child) for child in value]
    return value


def _unique_source_ids_from_value(value: object) -> list[str]:
    source_ids: list[str] = []
    if isinstance(value, dict):
        raw_source_ids = value.get("sourceIds")
        if isinstance(raw_source_ids, list):
            source_ids.extend(str(source_id).strip() for source_id in raw_source_ids if str(source_id).strip())
        for child in value.values():
            source_ids.extend(_unique_source_ids_from_value(child))
    elif isinstance(value, list):
        for child in value:
            source_ids.extend(_unique_source_ids_from_value(child))

    unique: list[str] = []
    seen: set[str] = set()
    for source_id in source_ids:
        if source_id in seen:
            continue
        seen.add(source_id)
        unique.append(source_id)
    return unique


def _filter_source_ids(value: object, allowed_source_ids: set[str]) -> object:
    if isinstance(value, dict):
        filtered: dict[str, object] = {}
        for key, child in value.items():
            if key == "sourceIds":
                source_ids = [
                    str(source_id).strip()
                    for source_id in child
                    if str(source_id).strip() in allowed_source_ids
                ] if isinstance(child, list) else []
                if source_ids:
                    filtered[key] = list(dict.fromkeys(source_ids))
                continue
            filtered[key] = _filter_source_ids(child, allowed_source_ids)
        return filtered
    if isinstance(value, list):
        return [_filter_source_ids(child, allowed_source_ids) for child in value]
    return value


def _normalize_explicit_source_refs(section: dict, raw_section: dict, planned_source_ids: list[str]) -> dict:
    planned = set(planned_source_ids)
    explicit_source_ids = [
        source_id
        for source_id in _unique_source_ids_from_value(raw_section)
        if source_id in planned
    ]
    filtered = _filter_source_ids(section, set(explicit_source_ids))
    local_source_ids = _unique_source_ids_from_value(filtered)
    if local_source_ids:
        filtered["sourceIds"] = local_source_ids
    else:
        filtered.pop("sourceIds", None)
    return filtered


def _generate_module_bundle(
    *,
    provider: dict,
    api_key: str,
    adapter: str,
    selected_model: str,
    plan: dict,
    module_outline: dict,
    module_number: int,
    source_urls: list[str] | None,
    source_ids: list[str],
    source_records: list[dict[str, object]],
    existing_modules: list[dict],
    level: str | None,
    pacing_label: str,
    max_stage_timeout_seconds: float | None = None,
    source_context_index: dict[str, dict] | None = None,
) -> dict:
    module_id = str(module_outline.get("id") or f"module-{module_number}")
    module_title = str(module_outline.get("title") or f"Module {module_number}")
    module_source_ids = _source_ids_from_outline(module_outline, source_ids)
    sections: list[dict] = []
    module_usage: list[dict] = []
    stages: list[dict] = []
    media_logs: list[dict] = []

    for lesson_index, lesson_outline in enumerate(_module_lesson_outlines(module_outline), start=1):
        lesson_title = str(lesson_outline.get("title") or f"Lesson {lesson_index}")
        lesson_source_ids = _source_ids_from_outline(lesson_outline, module_source_ids)
        stage = f"module_{module_number}_lesson_{lesson_index}"
        lesson_source_context = compact_source_context_for_stage(
            source_context_index=source_context_index or {},
            source_ids=lesson_source_ids,
            query_values=[plan.get("title"), module_title, module_outline, lesson_title, lesson_outline],
        )
        if lesson_source_context is None:
            lesson_source_context = {}
        lesson_source_context["librarySections"] = lesson_outline.get("librarySections", [])
        try:
            objectives = lesson_outline.get("plannedLearningObjectives") or lesson_outline.get("learningObjectives") or []
            if not isinstance(objectives, list):
                objectives = []
            authored = generate_educational_artifact(
                kind="slideshow",
                request=ArtifactAuthoringRequest(
                    request=f"Create the instructional presentation for {lesson_title}. Teach the planned learning objectives using the supplied evidence.",
                    title=lesson_title,
                    academic_level=str(level or plan.get("level") or ""),
                    purpose="instruction",
                    objectives=[str(item) for item in objectives if str(item).strip()][:40],
                    source_queries=[lesson_title, module_title, str(plan.get("title") or "")],
                    source_context=lesson_source_context,
                    course_context={"courseTitle": plan.get("title"), "module": module_outline, "sectionOutline": lesson_outline},
                    instructional_duration_minutes=(lesson_outline.get("instructionalBudget") or {}).get("minutes") if isinstance(lesson_outline.get("instructionalBudget"), dict) else None,
                ),
                provider_id=str(provider.get("id") or "openai"),
                api_key=api_key,
                model=selected_model,
            )
            presentation = authored["document"]
            presentation["sourceReferences"] = authored["sourceReferences"]
            if isinstance(authored.get("review"), dict) and isinstance(authored["review"].get("instructionalScriptBudget"), dict):
                presentation["authoringMetadata"] = {
                    **(presentation.get("authoringMetadata") if isinstance(presentation.get("authoringMetadata"), dict) else {}),
                    "instructionalScriptBudget": authored["review"]["instructionalScriptBudget"],
                }
            section = {
                "id": f"module-{module_number}-lesson-{lesson_index}",
                "title": lesson_title,
                "pageType": "learn",
                "sectionType": "lesson",
                "learningObjectives": [str(item) for item in objectives if str(item).strip()],
                "sourceIds": lesson_source_ids,
                "content": [{"type": "slideshow", "title": lesson_title, "presentationDocument": presentation}],
            }
            section_response = {"usage": authored.get("usage", {}), "authoring": {"evidenceCount": authored.get("evidenceCount", 0)}}
        except CourseAgentError as exc:
            partial_module = {"id": module_id, "title": module_title, "sourceIds": module_source_ids, "sections": sections}
            partial_course = _partial_course_from_stages(
                plan=plan,
                source_records=source_records,
                modules=[*existing_modules, partial_module],
                level=level,
            )
            stages.append(
                {
                    "stage": stage,
                    "status": "failed",
                    "module_outline": module_outline,
                    "completed_section_count": len(sections),
                    "error": str(exc),
                }
            )
            raise CourseAgentError(str(exc), trace={**getattr(exc, "trace", {}), "stages": stages, "partial_course": partial_course}) from exc
        raw_section = section
        section = _coerce_generated_section(
            section,
            fallback_id=f"module-{module_number}-lesson-{lesson_index}",
            fallback_title=lesson_title,
            page_type="learn",
            section_type="lesson",
            source_ids=lesson_source_ids,
        )
        section = _normalize_explicit_source_refs(section, raw_section, lesson_source_ids)
        section = _with_generation_outline_metadata(
            section,
            module_outline=module_outline,
            section_outline=lesson_outline,
            source_ids=lesson_source_ids,
            role="lesson",
        )
        sections.append(section)
        module_usage.append({"stage": stage, "usage": section_response.get("usage", {})})
        stages.append(
            {
                "stage": stage,
                "status": "passed",
                "section_id": section.get("id"),
                "section_title": section.get("title"),
                **_source_context_stats(lesson_source_context),
            }
        )

    media_stage = f"module_{module_number}_media"
    if module_outline.get("contentComposition") == "independent-artifacts-v1":
        reason = "Artifact-only courses place supported video/reader activities inside Assessment V1; standalone media blocks are disabled."
        media_logs.append({"stage": media_stage, "status": "skipped", "module_id": module_id, "module_title": module_title, "reason": reason})
        stages.append({"stage": media_stage, "status": "skipped", "reason": reason})
    else:
        media_source_context = compact_source_context_for_stage(
            source_context_index=source_context_index or {},
            source_ids=module_source_ids,
            query_values=[plan.get("title"), module_title, module_outline, [section.get("title") for section in sections]],
        )
        try:
            media_payload, media_response = _model_json(
                provider=provider,
                api_key=api_key,
                adapter=adapter,
                model=selected_model,
                stage=media_stage,
                timeout_seconds=max_stage_timeout_seconds,
                messages=_staged_media_messages(
                    plan=plan,
                    module_outline=module_outline,
                    module_number=module_number,
                    lesson_sections=sections,
                    available_source_ids=module_source_ids,
                    source_urls=source_urls,
                    source_context=media_source_context,
                ),
            ) if module_source_ids else ({"available": False, "reason": "No sources were available for media."}, {})
            media_block, media_skip_reason = _coerce_media_block(media_payload, module_source_ids)
            if media_block and _insert_media_block(sections, media_block):
                module_usage.append({"stage": media_stage, "usage": media_response.get("usage", {})})
                stages.append(
                    {
                        "stage": media_stage,
                        "status": "passed",
                        "block_title": media_block.get("title"),
                        **_source_context_stats(media_source_context),
                    }
                )
            else:
                media_logs.append(
                    {
                        "stage": media_stage,
                        "status": "skipped",
                        "module_id": module_id,
                        "module_title": module_title,
                        "reason": media_skip_reason or "Media block could not be inserted.",
                    }
                )
                stages.append({"stage": media_stage, "status": "skipped", "reason": media_skip_reason})
        except CourseAgentError as exc:
            media_logs.append(
                {
                    "stage": media_stage,
                    "status": "failed_nonfatal",
                    "module_id": module_id,
                    "module_title": module_title,
                    "error": str(exc),
                    "trace": getattr(exc, "trace", {}),
                }
            )
            stages.append({"stage": media_stage, "status": "failed_nonfatal", "error": str(exc)})

    quiz_stage = f"module_{module_number}_quiz"
    quiz_source_context = compact_source_context_for_stage(
        source_context_index=source_context_index or {},
        source_ids=module_source_ids,
        query_values=[plan.get("title"), module_title, module_outline, sections],
    )
    try:
        assessment_evidence = _instructional_artifacts_from_sections(sections)
        assessment_objectives = [
            str(item).strip()
            for section in sections
            for item in (section.get("learningObjectives") if isinstance(section.get("learningObjectives"), list) else [])
            if str(item).strip()
        ]
        authored_assessment = generate_educational_artifact(
            kind="assessment",
            request=ArtifactAuthoringRequest(
                request=f"Create the Apply assessment for module {module_title}. Assess only objectives actually taught in the supplied instructional artifacts.",
                title=f"Apply: {module_title}",
                academic_level=str(level or plan.get("level") or ""),
                purpose="practice and assessment",
                objectives=assessment_objectives[:40],
                source_queries=[module_title, *assessment_objectives[:5]],
                source_context=quiz_source_context,
                instructional_artifacts=assessment_evidence,
                prior_assignments=_prior_assignment_summaries(existing_modules),
                course_context={"courseTitle": plan.get("title"), "module": module_outline, "priorModules": existing_modules[-4:]},
            ),
            provider_id=str(provider.get("id") or "openai"),
            api_key=api_key,
            model=selected_model,
        )
        quiz_section = {
            "id": f"module-{module_number}-quiz",
            "title": f"Apply: {module_title}",
            "pageType": "apply",
            "sectionType": "assessment",
            "sourceIds": [],
            "sourceReferences": authored_assessment["sourceReferences"],
            "assessmentDocument": authored_assessment["document"],
        }
        quiz_response = {"usage": authored_assessment.get("usage", {}), "authoring": {"evidenceCount": authored_assessment.get("evidenceCount", 0)}}
    except CourseAgentError as exc:
        partial_module = {"id": module_id, "title": module_title, "sourceIds": module_source_ids, "sections": sections}
        partial_course = _partial_course_from_stages(
            plan=plan,
            source_records=source_records,
            modules=[*existing_modules, partial_module],
            level=level,
        )
        stages.append(
            {
                "stage": quiz_stage,
                "status": "failed",
                "module_outline": module_outline,
                "completed_section_count": len(sections),
                "error": str(exc),
            }
        )
        raise CourseAgentError(str(exc), trace={**getattr(exc, "trace", {}), "stages": stages, "partial_course": partial_course}) from exc
    quiz_section = _coerce_generated_section(
        quiz_section,
        fallback_id=f"module-{module_number}-quiz",
        fallback_title=f"Quiz: {module_title}",
        page_type="apply",
        section_type="assessment",
        source_ids=[],
    )
    quiz_section = _strip_source_ids(quiz_section)
    quiz_section = _with_generation_outline_metadata(
        quiz_section,
        module_outline=module_outline,
        section_outline=None,
        source_ids=[],
        role="assessment",
    )
    quiz_section = _strip_source_ids(quiz_section)
    try:
        quiz_section = _course_assessment_reference(quiz_section, plan=plan, module_id=module_id, module_title=module_title)
    except ValueError as exc:
        raise CourseAgentError(
            f"Generated standalone assessment failed validation: {exc}",
            trace={"stages": [*stages, {"stage": quiz_stage, "status": "failed_validation", "error": str(exc)}]},
        ) from exc
    sections.extend(quiz_section)
    module_usage.append({"stage": quiz_stage, "usage": quiz_response.get("usage", {})})
    stages.append({"stage": quiz_stage, "status": "passed", "section_ids": [section.get("id") for section in quiz_section], **_source_context_stats(quiz_source_context)})

    summary_stage = f"module_{module_number}_summary"
    summary_source_context = compact_source_context_for_stage(
        source_context_index=source_context_index or {},
        source_ids=module_source_ids,
        query_values=[plan.get("title"), module_title, module_outline, sections],
    )
    try:
        summary_section, summary_response = _model_json(
            provider=provider,
            api_key=api_key,
            adapter=adapter,
            model=selected_model,
            stage=summary_stage,
            timeout_seconds=max_stage_timeout_seconds,
            messages=_staged_summary_messages(
                plan=plan,
                module_outline=module_outline,
                module_number=module_number,
                lesson_sections=sections,
                available_source_ids=module_source_ids,
                source_urls=source_urls,
                pacing_label=pacing_label,
                source_context=summary_source_context,
            ),
        )
    except CourseAgentError as exc:
        partial_module = {"id": module_id, "title": module_title, "sourceIds": module_source_ids, "sections": sections}
        partial_course = _partial_course_from_stages(
            plan=plan,
            source_records=source_records,
            modules=[*existing_modules, partial_module],
            level=level,
        )
        stages.append(
            {
                "stage": summary_stage,
                "status": "failed",
                "module_outline": module_outline,
                "completed_section_count": len(sections),
                "error": str(exc),
            }
        )
        raise CourseAgentError(str(exc), trace={**getattr(exc, "trace", {}), "stages": stages, "partial_course": partial_course}) from exc
    raw_summary_section = summary_section
    summary_section = _coerce_generated_section(
        summary_section,
        fallback_id=f"module-{module_number}-summary",
        fallback_title=f"{pacing_label} {module_number} Concept Review",
        page_type="learn",
        section_type="summary",
        source_ids=module_source_ids,
    )
    summary_section = _normalize_explicit_source_refs(summary_section, raw_summary_section, module_source_ids)
    summary_section = _with_generation_outline_metadata(
        summary_section,
        module_outline=module_outline,
        section_outline=None,
        source_ids=module_source_ids,
        role="summary",
    )
    summary_section = _normalize_summary_for_pacing(summary_section, pacing_label)
    summary_source_ids = _unique_source_ids_from_value(summary_section)
    if summary_source_ids:
        summary_section["sourceIds"] = summary_source_ids
    else:
        summary_section.pop("sourceIds", None)
    sections.append(summary_section)
    module_usage.append({"stage": summary_stage, "usage": summary_response.get("usage", {})})
    stages.append(
        {
            "stage": summary_stage,
            "status": "passed",
            "section_id": summary_section.get("id"),
            **_source_context_stats(summary_source_context),
        }
    )

    module = {"id": module_id, "title": module_title, "sourceIds": module_source_ids, "sections": sections}
    stages.append({"stage": f"module_{module_number}", "status": "assembled", "module_id": module_id, "module_title": module_title})
    return {
        "module_number": module_number,
        "module": module,
        "usage": module_usage,
        "stages": stages,
        "media_logs": media_logs,
    }
