
from __future__ import annotations

import json

from app.course_agent_prompting import _source_ids_for_input, load_behavioral_contract
from app.course_agent_lesson_prompting import _presentation_document_example


def _concepts_from_sections(sections: list[dict]) -> list[dict[str, str]]:
    concepts: list[dict[str, str]] = []
    for section in sections:
        section_id = str(section.get("id") or "")
        metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
        outline = metadata.get("generationOutline") if isinstance(metadata.get("generationOutline"), dict) else {}
        for objective in section.get("learningObjectives", outline.get("plannedLearningObjectives", [])):
            if isinstance(objective, str) and objective.strip():
                concepts.append({"name": objective.strip(), "description": "Learning objective to assess against the supplied instructional artifact.", "sourceSectionId": section_id})
        for keyword in outline.get("plannedConceptKeywords", []):
            if isinstance(keyword, str) and keyword.strip():
                concepts.append({"name": keyword.strip(), "description": "Planned concept; use only if it is taught in the supplied instructional artifact.", "sourceSectionId": section_id})
        content = section.get("content")
        if not isinstance(content, list):
            continue
        for block in content:
            if not isinstance(block, dict):
                continue
            if block.get("type") in {"conceptCard", "concept_card"}:
                name = str(block.get("name") or block.get("title") or block.get("heading") or "").strip()
                description = str(block.get("description") or block.get("body") or block.get("value") or block.get("text") or "").strip()
                if name and description:
                    concepts.append({"name": name, "description": description, "sourceSectionId": section_id})
                continue
            if block.get("type") not in {"conceptCards", "concept_cards"}:
                continue
            raw_concepts = block.get("concepts")
            if not isinstance(raw_concepts, list):
                continue
            for concept in raw_concepts:
                if not isinstance(concept, dict):
                    continue
                name = str(concept.get("name") or "").strip()
                description = str(concept.get("description") or "").strip()
                if name and description:
                    concepts.append({"name": name, "description": description, "sourceSectionId": section_id})
    return concepts


def _instructional_artifacts_from_sections(sections: list[dict]) -> list[dict]:
    """Provide the assessment writer with the actual instructional artifacts, not only their outline."""
    artifacts: list[dict] = []
    for section in sections[:24]:
        if not isinstance(section, dict):
            continue
        item = {"sectionId": section.get("id"), "title": section.get("title"), "content": []}
        for block in section.get("content", [])[:80] if isinstance(section.get("content"), list) else []:
            if not isinstance(block, dict):
                continue
            if block.get("type") == "slideshow":
                presentation = block.get("presentationDocument")
                slides = presentation.get("slides", []) if isinstance(presentation, dict) else []
                slide_evidence = []
                for slide in slides[:60] if isinstance(slides, list) else []:
                    if not isinstance(slide, dict):
                        continue
                    objects = []
                    for obj in slide.get("objects", [])[:100] if isinstance(slide.get("objects"), list) else []:
                        if isinstance(obj, dict) and obj.get("type") in {"text", "equation", "slide-application", "slide-instrument"}:
                            evidence_object = {"type": obj.get("type"), "text": obj.get("text") or obj.get("value") or obj.get("latex")}
                            if obj.get("type") == "slide-application":
                                evidence_object.update({"applicationId": obj.get("applicationId"), "config": obj.get("config"), "interactionMode": obj.get("interactionMode")})
                            elif obj.get("type") == "slide-instrument":
                                evidence_object.update({"sourceTool": obj.get("sourceTool"), "sourceDocument": obj.get("sourceDocument"), "renderOptions": obj.get("renderOptions")})
                            objects.append(evidence_object)
                    slide_evidence.append({"title": slide.get("title"), "notes": slide.get("notes"), "learningObjectives": slide.get("learningObjectives", []), "objects": objects})
                item["content"].append({
                    "type": "slideshow",
                    "title": block.get("title"),
                    "slides": slide_evidence,
                    "sourceReferences": presentation.get("sourceReferences", [])[:24] if isinstance(presentation, dict) and isinstance(presentation.get("sourceReferences"), list) else [],
                })
            else:
                # Preserve authored lesson text, readings, worked examples, equations, and tool instructions.
                compact = {key: value for key, value in block.items() if key not in {"sourceIds", "assets", "dataUrl", "imageData"}}
                item["content"].append(compact)
        artifacts.append(item)
    # Keep the real instructional evidence useful without turning one quiz call into a course dump.
    while artifacts and len(json.dumps(artifacts, ensure_ascii=False)) > 48_000:
        last = artifacts[-1]
        if last.get("content"):
            last["content"].pop()
        else:
            artifacts.pop()
        if last in artifacts and not last.get("content"):
            artifacts.remove(last)
    return artifacts


def _prior_assignment_summaries(modules: list[dict] | None) -> list[dict]:
    summaries: list[dict] = []
    for module in (modules or [])[-8:]:
        if not isinstance(module, dict):
            continue
        for section in module.get("sections", []) if isinstance(module.get("sections"), list) else []:
            if not isinstance(section, dict) or (section.get("pageType") != "apply" and section.get("sectionType") not in {"assessment", "project"}):
                continue
            entry = {"moduleTitle": module.get("title"), "title": section.get("title"), "tasks": []}
            for block in section.get("content", []) if isinstance(section.get("content"), list) else []:
                if not isinstance(block, dict):
                    continue
                if block.get("type") == "quiz":
                    questions = block.get("questions", block.get("questionBank", []))
                    entry["tasks"].extend({"type": "quiz", "question": str(q.get("question") or "")[:500]} for q in questions[:20] if isinstance(q, dict))
                elif block.get("type") in {"project", "assessmentActivity"}:
                    entry["tasks"].append({"type": block.get("type"), "title": block.get("title"), "instructions": block.get("instructions")})
            summaries.append(entry)
    while summaries and len(json.dumps(summaries, ensure_ascii=False)) > 16_000:
        summaries[-1]["tasks"].pop() if summaries[-1].get("tasks") else summaries.pop()
        if summaries and not summaries[-1].get("tasks"):
            summaries.pop()
    return summaries


def _staged_quiz_messages(
    *,
    plan: dict,
    module_outline: dict,
    module_number: int,
    lesson_sections: list[dict],
    source_urls: list[str] | None = None,
    available_source_ids: list[str] | None = None,
    source_context: dict | None = None,
    previous_modules: list[dict] | None = None,
) -> list[dict[str, str]]:
    source_ids = available_source_ids or _source_ids_for_input(source_urls)
    return [
        {
            "role": "system",
            "content": (
                f"{load_behavioral_contract('module_quiz_assessment')}\n\n"
                "Return one JSON object for one coherent Apply activity. Use supported Assessment V1 task types (quiz, generated, multipart, atom, response, reader, video) as appropriate. Use a generated task only when a validated published generator snapshot is supplied; never invent one. Multipart tasks require explicit weights and valid earlier-part dependencies. Ordinary course assignments must not combine different activity types in one section: the course workflow will split heterogeneous task groups into independently navigable sections. Keep multiple questions or exercises of the same activity type together. "
                "Keep written response, reading, and video activities ungraded unless an implemented deterministic grader exists. Native-tool tasks must use the registered tool's validated initial document and supported deterministic requirements. "
                "Return the complete validated Assessment V1 document only as the assessmentDocument working artifact; the course wrapper will contain only its versioned reference. "
                "Assess only what the actual supplied instructional artifacts teach. When project, lab, simulation, portfolio, or submission grading is required, use the existing project-section workflow instead."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "stage": "quiz_draft",
                    "course": {"title": plan.get("title"), "scope": plan.get("scope")},
                    "module_number": module_number,
                    "module_outline": module_outline,
                    "lesson_section_titles": [section.get("title") for section in lesson_sections],
                    "concepts_to_assess": _concepts_from_sections(lesson_sections),
                    "actual_instructional_artifacts": _instructional_artifacts_from_sections(lesson_sections),
                    "prior_assignments": _prior_assignment_summaries(previous_modules),
                    "available_source_ids": source_ids,
                    "source_context": source_context or {},
                    "source_context_rule": (
                        "Use source_context.sources as bounded evidence for quiz questions. "
                        "Do not assess details that are not taught in lesson_sections or supported by the bounded excerpts."
                    ),
                    "evidence_rule": (
                        "Only assess concepts taught in this module. Do not include sourceIds on the Apply section, "
                        "quiz block, or questions; the assessment references the course content itself and should not render a source footer."
                    ),
                    "assessment_scope_rule": (
                        "Choose among implemented Assessment V1 task types according to the planned objectives and learner activity. A normal assignment section contains only one task type. Multiple task types are permitted only for an intentionally integrated examination, multipart problem, practical, or project; such a decision requires an explicit pedagogical rationale in assessmentComposition.mode='integrated' and assessmentComposition.rationale. Never use an integrated document to bundle unrelated activities. "
                        "If a desired rubric grader or instrument mode is unsupported, use an honest ungraded response/practice alternative or record a capability gap. Do not claim unsupported grading."
                    ),
                    "instructional_artifact_rule": (
                        "Use the actual preceding Slideshow slides and substantive speaker notes/scripts, assigned-reading references, and prior assignments. "
                        "Use prior_assignments to avoid repeating the same prompts and to provide appropriate progression. Do not infer that an assigned reading was taught unless lesson material establishes it."
                    ),
                    "question_count_rule": "Choose a useful question count based on the assessment plan; do not impose a universal item quota.",
                    "required_shape": {
                        "id": f"module-{module_number}-quiz",
                        "title": f"Quiz: {module_outline.get('title') or f'Module {module_number}'}",
                        "pageType": "apply",
                        "sectionType": "assessment",
                        "assessmentDocument": {
                            "format": "lycium-assessment",
                            "version": 1,
                            "id": "generated-assessment-id",
                            "revision": 1,
                            "title": f"Apply: {module_outline.get('title') or f'Module {module_number}'}",
                            "description": "A learner-directed activity based only on the supplied instruction.",
                            "grading": "graded",
                            "passingScore": 70,
                            "completionPolicy": "all_tasks",
                            "tasks": [
                                {"id": "quiz-1", "type": "quiz", "title": "Knowledge check", "instructions": "Apply the taught method.", "data": {"questions": [{"id": "q1", "question": "Question taught in the supplied lesson", "options": ["Correct", "Plausible distractor"], "answers": [0]}]}},
                            ],
                        },
                        "content": [],
                    },
                },
                indent=2,
            ),
        },
    ]


def _staged_summary_messages(
    *,
    plan: dict,
    module_outline: dict,
    module_number: int,
    lesson_sections: list[dict],
    source_urls: list[str] | None = None,
    available_source_ids: list[str] | None = None,
    pacing_label: str = "Module",
    source_context: dict | None = None,
) -> list[dict[str, str]]:
    source_ids = available_source_ids or _source_ids_for_input(source_urls)
    presentation_example = _presentation_document_example(
        f"{pacing_label} {module_number} review presentation",
        f"module-{module_number}-summary",
        source_ids,
    )
    return [
        {
            "role": "system",
            "content": (
                f"{load_behavioral_contract('module_summary_section')}\n\n"
                "Return one optional artifact-backed summary section. If a summary adds value, place it inside a Slideshow or ungraded Assessment V1 artifact."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "stage": "summary_draft",
                    "course": {"title": plan.get("title"), "scope": plan.get("scope")},
                    "module_number": module_number,
                    "module_outline": module_outline,
                    "concepts_to_include": _concepts_from_sections(lesson_sections),
                    "available_source_ids": source_ids,
                    "source_context": source_context or {},
                    "source_context_rule": "Use source_context only for evidence actually needed by the optional summary artifact.",
                    "source_reference_rule": "Reference only sources used by the summary artifact. Keep objective and concept alignment as non-rendering metadata.",
                    "required_shape": {
                        "id": f"module-{module_number}-summary",
                        "title": f"{pacing_label} {module_number} Concept Review",
                        "pageType": "learn",
                        "sectionType": "summary",
                        "content": [{"type": "slideshow", "presentationDocument": presentation_example}],
                    },
                },
                indent=2,
            ),
        },
    ]
