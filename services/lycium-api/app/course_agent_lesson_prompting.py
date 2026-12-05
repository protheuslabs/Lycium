
from __future__ import annotations

import json

from app.course_agent_prompting import _source_ids_for_input, load_behavioral_contract


def _presentation_document_example(title: str, lesson_id: str, source_ids: list[str]) -> dict:
    return {
        "version": 1,
        "id": "replace-with-stable-presentation-id",
        "title": title,
        "theme": "scientific-blue",
        "slides": [{
            "id": "replace-with-unique-slide-id",
            "title": "Replace with an instructional slide title",
            "layout": "title-content",
            "background": "#ffffff",
            "notes": "Replace with a substantive, source-grounded teaching script that complements the visible slide.",
            "learningObjectives": [],
            "transition": "instant",
            "objects": [],
        }],
        "assets": [],
        "courseAssociation": {"courseId": "", "lessonId": lesson_id, "resourceIds": source_ids},
    }


def _staged_module_messages(
    *,
    plan: dict,
    module_outline: dict,
    module_number: int,
    source_urls: list[str] | None,
    source_context: dict | None = None,
) -> list[dict[str, str]]:
    source_ids = _source_ids_for_input(source_urls)
    pacing_label = "Module"
    presentation_example = _presentation_document_example("Replace with lesson presentation title", "lesson-id", source_ids)
    return [
        {
            "role": "system",
            "content": (
                f"{load_behavioral_contract()}\n\n"
                "Return only one JSON object for this module. Do not return the whole course. "
                "Return a structural course section containing only an independent artifact reference."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "stage": "module_draft",
                    "course": {
                        "title": plan.get("title"),
                        "shortDescription": plan.get("shortDescription"),
                        "scope": plan.get("scope"),
                    },
                    "module_number": module_number,
                    "module_outline": module_outline,
                    "available_source_ids": source_ids,
                    "source_context": source_context or {},
                    "source_context_rule": (
                        "Use source_context.sources as the bounded source evidence for this stage. "
                        "Do not assume omitted parts of uploaded files are available to the learner-facing draft."
                    ),
                    "required_shape": {
                        "id": module_outline.get("id") or f"module-{module_number}",
                        "title": module_outline.get("title") or f"{pacing_label} {module_number}",
                        "sourceIds": source_ids,
                        "sections": [
                            {
                                "id": f"module-{module_number}-lesson-1",
                                "title": "Lesson title",
                                "pageType": "learn",
                                "sectionType": "lesson",
                                "sourceIds": source_ids,
                                "learningObjectives": ["Measurable objective metadata; not a learner-facing block."],
                                "content": [{"type": "slideshow", "presentationDocument": presentation_example}],
                            },
                            {
                                "id": f"module-{module_number}-quiz",
                                "title": "Quiz: Module topic",
                                "pageType": "apply",
                                "sectionType": "assessment",
                                "sourceIds": source_ids,
                                "content": [{"type": "assessmentActivity", "assessmentDocument": {"format": "lycium-assessment", "version": 1}}],
                            },
                            {
                                "id": f"module-{module_number}-summary",
                                "title": f"{pacing_label} {module_number} Concept Review",
                                "pageType": "learn",
                                "sectionType": "summary",
                                "sourceIds": source_ids,
                                "content": [{"type": "slideshow", "presentationDocument": presentation_example}],
                            },
                        ],
                    },
                },
                indent=2,
            ),
        },
    ]


def _staged_lesson_messages(
    *,
    plan: dict,
    module_outline: dict,
    module_number: int,
    lesson_number: int,
    lesson_title: str,
    source_urls: list[str] | None = None,
    lesson_outline: dict | None = None,
    available_source_ids: list[str] | None = None,
    source_context: dict | None = None,
) -> list[dict[str, str]]:
    source_ids = available_source_ids if available_source_ids is not None else _source_ids_for_input(source_urls)
    presentation_example = _presentation_document_example(lesson_title, str((lesson_outline or {}).get("id") or f"lesson-{lesson_number}"), source_ids)
    has_excerpts = bool(source_context and source_context.get("sources"))
    uses_supplied_sources = bool(has_excerpts or source_ids or source_urls)
    return [
        {
            "role": "system",
            "content": (
                f"{load_behavioral_contract('section_fill')}\n\n"
                "Return only one JSON object for one Learn section. Do not return the module or the whole course. "
                "Return one artifact-backed structural section. Do not place standalone learner content in the course wrapper."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "stage": "lesson_draft",
                    "course": {
                        "title": plan.get("title"),
                        "shortDescription": plan.get("shortDescription"),
                        "scope": plan.get("scope"),
                    },
                    "module_number": module_number,
                    "module_outline": module_outline,
                    "section_outline": lesson_outline or {},
                    "lesson_number": lesson_number,
                    "lesson_title": lesson_title,
                    "available_source_ids": source_ids,
                    "source_context": source_context or {},
                    "source_context_rule": (
                        "Use only these bounded excerpts as source evidence for this section. "
                        "If the excerpts do not support a claim, avoid the claim or frame it as a source gap."
                        if uses_supplied_sources else
                        "No source excerpts support this lesson. Teach the established subject matter from your "
                        "own knowledge. Do not invent citations, reference markers, URLs, or source IDs. "
                        "Avoid uncertain claims and label invented scenarios or data as illustrative."
                    ),
                    "section_evidence_rule": (
                        "Treat section_outline as binding when present. Teach all of its required concepts and skills. "
                        "Reference only assigned sources actually used. "
                        "Use instructionalMethods as the planned teaching approach where supported by the format catalog. "
                        "Record unavailable methods or assets as capability gaps rather than inventing configurations."
                    ),
                    "teaching_rule": (
                        "Create a complete Slideshow V1 document for the section and return it as a presentationDocument "
                        "inside the sole slideshow block. Speaker notes are the substantive spoken script: explain "
                        "reasoning, terminology, worked examples, misconceptions, and concept relationships. Retrieve "
                        "more relevant source excerpts when evidence is inadequate. Avoid filler and arbitrary length quotas. "
                        "The visible slides and notes must complement, not duplicate, one another."
                    ),
                    "visualization_rule": (
                        "For domain-specific visuals, select an existing native educational application when its actual "
                        "renderer can represent the intended content. Preserve its structured source document and use a "
                        "clean static rendering or registered iframe application as appropriate. Do not approximate a "
                        "supported native visualization with generic shapes. Use generic shapes for conceptual illustrations "
                        "and unsupported visualizations. Apply this capability rule across subjects without domain-specific branches."
                    ),
                    "required_shape": {
                        "id": (lesson_outline or {}).get("id") or f"module-{module_number}-lesson-{lesson_number}",
                        "title": lesson_title,
                        "pageType": "learn",
                        "sectionType": "lesson",
                        "sourceIds": source_ids,
                        "learningObjectives": ["Measurable objective metadata."],
                        "content": [{"type": "slideshow", "presentationDocument": presentation_example}],
                    },
                },
                indent=2,
            ),
        },
    ]


def _staged_media_messages(
    *,
    plan: dict,
    module_outline: dict,
    module_number: int,
    lesson_sections: list[dict],
    source_urls: list[str] | None = None,
    available_source_ids: list[str] | None = None,
    source_context: dict | None = None,
) -> list[dict[str, str]]:
    source_ids = available_source_ids or _source_ids_for_input(source_urls)
    return [
        {
            "role": "system",
            "content": (
                f"{load_behavioral_contract('section_fill')}\n\n"
                "Return only one JSON object for an optional source-backed media block. "
                "This compatibility stage is for legacy course sections only. New artifact-only courses must place video activities inside Assessment V1 or omit unsupported media; never insert a standalone video block into a new course section. "
                "If no reputable source-backed video is available from the provided sources, return available:false with a reason. "
                "Do not invent a video URL. If only part of a video is relevant, add block.clip.startSeconds and block.clip.endSeconds as integer seconds."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "stage": "media_draft",
                    "course": {"title": plan.get("title"), "scope": plan.get("scope")},
                    "module_number": module_number,
                    "module_outline": module_outline,
                    "lesson_section_titles": [section.get("title") for section in lesson_sections],
                    "available_source_ids": source_ids,
                    "source_context": source_context or {},
                    "source_context_rule": (
                        "Use source_context only to decide whether a source-backed media candidate is available. "
                        "Do not invent a video or media URL from an uploaded document excerpt."
                    ),
                    "source_urls": source_urls or [],
                    "required_shape": {
                        "available": True,
                        "reason": "Why this video supports the module, or why no video is available.",
                        "block": {
                            "type": "video",
                            "url": "https://source-backed-video-url",
                            "sourceIds": source_ids,
                            "clip": {"startSeconds": 0, "endSeconds": 300},
                        },
                    },
                },
                indent=2,
            ),
        },
    ]
