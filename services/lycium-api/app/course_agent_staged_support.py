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

from app.course_agent_staged_support_string_list import (
    DEFAULT_MODULE_PARALLELISM,
    _string_list,
    _assessment_document_for_course_section,
    _validate_generated_assessment_document,
    _course_assessment_reference,
    _with_generation_outline_metadata,
    _plan_timeout_seconds,
    _bounded_timeout_seconds,
    _infer_pacing_label,
    _normalize_summary_for_pacing,
    _resume_modules_from_course,
    _module_has_filled_content,
    _resume_trace,
    _failure_trace_context,
    _source_context_stats,
    _strip_source_ids,
    _unique_source_ids_from_value,
    _filter_source_ids,
)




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
                "sectionType": "lecture",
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
