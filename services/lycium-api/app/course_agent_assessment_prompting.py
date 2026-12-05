
from __future__ import annotations

import json

from app.course_agent_prompting import _source_ids_for_input, load_behavioral_contract


def _concepts_from_sections(sections: list[dict]) -> list[dict[str, str]]:
    concepts: list[dict[str, str]] = []
    for section in sections:
        section_id = str(section.get("id") or "")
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
                        if isinstance(obj, dict) and obj.get("type") in {"text", "equation"}:
                            objects.append({"type": obj.get("type"), "text": obj.get("text") or obj.get("value") or obj.get("latex")})
                    slide_evidence.append({"title": slide.get("title"), "notes": slide.get("notes"), "learningObjectives": slide.get("learningObjectives", []), "objects": objects})
                item["content"].append({"type": "slideshow", "title": block.get("title"), "slides": slide_evidence})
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
                "Return one JSON object for one Apply section. Prefer a standalone Assessment V1 document in the top-level assessmentDocument property, composed from supported task types (quiz, atom, response, reader, video) as educationally appropriate. "
                "Keep written response, reading, and video activities ungraded unless an implemented deterministic grader exists. Atom Studio tasks must include a concrete initialDocument and deterministic requirements. "
                "For legacy-compatible quiz output, also provide the required course section content; the pipeline will convert it to an independent Assessment V1 artifact. "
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
                        "This stage is for question-bank assessments, including longer tests. "
                        "Other mastery evidence belongs in an Apply section with a project block, rubric, submission policy, and graderWorkflow metadata."
                    ),
                    "instructional_artifact_rule": (
                        "Use actual lesson text, worked examples, equations, assigned-reading references, embedded-tool instructions, and Slideshow slide content, including speaker notes/scripts. "
                        "Use prior_assignments to avoid repeating the same prompts and to provide appropriate progression. Do not infer that an assigned reading was taught unless lesson material establishes it."
                    ),
                    "minimum_question_count": 10,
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
                                {"id": "atom-1", "type": "atom", "title": "Atomic model", "instructions": "Construct the requested atom.", "initialDocument": {"version": 1, "protons": 6, "neutrons": 6, "electrons": 6, "orbitals": [], "orbitalSource": "generated"}, "requirements": {"protons": 6, "neutrons": 6, "electrons": 6, "requireGroundState": True}},
                                {"id": "response-1", "type": "response", "title": "Explain", "instructions": "Explain your reasoning.", "prompt": "Explain the result.", "required": True},
                                {"id": "reading-1", "type": "reader", "title": "Assigned reading", "instructions": "Read the assigned excerpt.", "reference": {"publicationId": "verified-publication-id", "mode": "excerpt", "startPdfPage": 10, "endPdfPage": 12}, "required": True},
                                {"id": "video-1", "type": "video", "title": "Demonstration", "instructions": "Watch the assigned clip.", "reference": {"url": "https://example.org/verified-video", "mode": "excerpt", "startSeconds": 30, "endSeconds": 90}, "required": True},
                            ],
                        },
                        "content": [
                            {
                                "type": "quiz",
                                "question_count_rule": "When a quiz task is included, include at least 10 questions unless the relevant assessment plan specifies a smaller formative check.",
                                "questions": [
                                    {
                                        "id": "q1",
                                        "question": "Question text",
                                        "options": ["Correct option", "Distractor", "Distractor", "Distractor"],
                                        "answers": [0],
                                    }
                                ],
                                "maxAttempts": "",
                                "timeLimitSeconds": "",
                                "passPercentage": 70,
                            }
                        ],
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
    return [
        {
            "role": "system",
            "content": (
                f"{load_behavioral_contract('module_summary_section')}\n\n"
                "Return only one JSON object for one module summary section. The summary is a concept-card inventory, not a prose recap."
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
                    "source_context_rule": (
                        "Use source_context only to keep concept definitions source-grounded. "
                        "The summary should still be a compact concept inventory copied from module Learn pages."
                    ),
                    "source_reference_rule": (
                        "Only include sourceIds that are copied from the concept cards or lesson sections being summarized. "
                        "Do not add the full module or course source list to the summary."
                    ),
                    "required_shape": {
                        "id": f"module-{module_number}-summary",
                        "title": f"{pacing_label} {module_number} Concept Review",
                        "pageType": "learn",
                        "sectionType": "summary",
                        "content": [
                            {"type": "heading", "title": f"{pacing_label} concepts"},
                            {
                                "type": "conceptCard",
                                "title": "Concept title copied from concepts_to_include",
                                "description": "Concise definition copied from concepts_to_include",
                                "sourceSectionId": "preserve sourceSectionId from concepts_to_include",
                            },
                        ],
                    },
                },
                indent=2,
            ),
        },
    ]
