from __future__ import annotations

import re
from typing import Any, Literal

from app.course_quality_source_evals import _eval_generation_outline_coverage, _eval_sources
from app.course_structure import (
    block_text as _block_text,
    content_blocks as _content,
    concept_items as _concept_items,
    is_concept_block as _is_concept_block,
    is_quiz_block as _is_quiz,
    is_summary_section as _is_summary,
    is_video_block as _is_video,
    modules as _modules,
    section_text as _section_text,
    sections as _sections,
    word_count as _word_count,
)


EvalSeverity = Literal["warning", "error"]

GENERIC_CONTENT_PATTERNS = [
    re.compile(pattern, re.IGNORECASE)
    for pattern in [
        r"\bthe model should\b",
        r"\bthe agent should\b",
        r"\bwrite (?:a|the) lesson\b",
        r"\bgenerate (?:instructional )?content\b",
        r"\bcontent goes here\b",
        r"\btodo\b",
        r"\bplaceholder\b",
        r"\blearners? (?:define|study|will learn|connect|practice explaining)\b",
        r"\bstudents? should\b",
        r"\bthis lesson supports the module objective\b",
        r"\bworking model studies\b",
    ]
]

OUTLINE_GENERIC_CONCEPTS = {
    "application",
    "applications",
    "applied_practice",
    "core",
    "core_concepts",
    "extension",
    "foundations",
    "practice",
    "review",
    "summary",
}
BROAD_MODULE_TITLE_TERMS = {
    "architecture",
    "challenge",
    "challenges",
    "data",
    "deployment",
    "engineering",
    "evaluation",
    "framework",
    "infrastructure",
    "introduction",
    "machine",
    "model",
    "models",
    "monitoring",
    "practice",
    "system",
    "systems",
    "training",
}
TEMPLATED_SECTION_TITLE_SUFFIXES = (
    "foundations",
    "applied practice",
)


def _finding(severity: EvalSeverity, message: str, location: str | None = None) -> dict[str, str]:
    payload = {"severity": severity, "message": message}
    if location:
        payload["location"] = location
    return payload


def _script_quality_signal(slide: dict[str, Any]) -> tuple[bool, str | None]:
    """Check for explanatory, complementary notes without imposing a length quota."""
    notes = str(slide.get("notes") or "").strip()
    if not notes:
        return False, "missing"
    visible_parts: list[str] = []
    for obj in slide.get("objects", []) if isinstance(slide.get("objects"), list) else []:
        if isinstance(obj, dict):
            visible_parts.extend(str(obj.get(key) or "") for key in ("text", "value", "latex"))
    note_words = set(re.findall(r"[a-z0-9]+", notes.lower()))
    visible_words = set(re.findall(r"[a-z0-9]+", " ".join(visible_parts).lower()))
    if len(note_words & visible_words) / max(1, len(note_words)) >= 0.78:
        return False, "repeats-visible-text"
    explanatory = re.compile(
        r"\b(because|therefore|so that|which means|in contrast|for example|notice|compare|"
        r"reason|derive|interpret|predict|assume|consequence|in other words|step|check|"
        r"means?|represents?|converts?|convert|multiply|divides?|calculate|distinguish|"
        r"identify|estimate|substitute|results? in|leads? to|first|then)\b",
        re.IGNORECASE,
    )
    if not explanatory.search(notes):
        return False, "no-explanatory-signal"
    return True, None


def _dimension(
    *,
    key: str,
    label: str,
    weight: float,
    score: float,
    findings: list[dict[str, str]],
    metrics: dict[str, int | float],
) -> dict[str, Any]:
    clipped = round(max(0.0, min(1.0, score)), 2)
    if any(finding["severity"] == "error" for finding in findings) or clipped < 0.55:
        status = "failed"
    elif findings or clipped < 0.85:
        status = "needs_review"
    else:
        status = "passed"

    return {
        "key": key,
        "label": label,
        "weight": weight,
        "score": clipped,
        "status": status,
        "findings": findings,
        "metrics": metrics,
    }


def _eval_structure(course: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    modules = _modules(course)
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == "independent-artifacts-v1"
    section_count = 0
    for module_index, module in enumerate(modules, start=1):
        sections = _sections(module)
        section_count += len(sections)
        if len(sections) < 3:
            findings.append(_finding("warning", "Module has fewer than three sections.", f"modules[{module_index}]"))
        if sections and not artifact_only and not _is_summary(sections[-1]):
            findings.append(_finding("error", "Module does not end with a summary/concept review section.", f"modules[{module_index}]"))
    if not modules:
        findings.append(_finding("error", "Course has no modules.", "modules"))

    module_score = min(1.0, len(modules) / 3) if modules else 0.0
    section_score = min(1.0, section_count / max(1, len(modules) * 3)) if modules else 0.0
    score = (module_score * 0.45) + (section_score * 0.35) + (0.2 if not any(f["severity"] == "error" for f in findings) else 0)
    return _dimension(key="structure", label="Course structure", weight=0.16, score=score, findings=findings, metrics={"moduleCount": len(modules), "sectionCount": section_count})


def _eval_instructional_substance(course: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    learn_sections: list[dict[str, Any]] = []
    example_sections = 0
    practice_sections = 0
    word_counts: list[int] = []
    script_coverage: list[float] = []
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == "independent-artifacts-v1"

    for module_index, module in enumerate(_modules(course), start=1):
        for section_index, section in enumerate(_sections(module), start=1):
            if section.get("pageType") != "learn" or _is_summary(section):
                continue
            learn_sections.append(section)
            location = f"modules[{module_index}].sections[{section_index}]"
            blocks = _content(section)
            text_parts: list[str] = []
            authored_slides: list[dict[str, Any]] = []
            for block in blocks:
                if block.get("type") != "slideshow":
                    continue
                document = block.get("presentationDocument")
                slides = document.get("slides", []) if isinstance(document, dict) else []
                for slide in slides if isinstance(slides, list) else []:
                    if not isinstance(slide, dict):
                        continue
                    authored_slides.append(slide)
                    text_parts.append(str(slide.get("notes") or ""))
                    for obj in slide.get("objects", []) if isinstance(slide.get("objects"), list) else []:
                        if isinstance(obj, dict):
                            text_parts.extend(str(obj.get(key) or "") for key in ("text", "value", "latex"))
                if not isinstance(document, dict) and block.get("presentationRef"):
                    findings.append(_finding("warning", "Presentation script could not be inspected because the versioned artifact was not resolved for this quality pass.", location))
            if artifact_only:
                signals = [_script_quality_signal(slide) for slide in authored_slides]
                script_coverage.append(sum(ok for ok, _reason in signals) / len(authored_slides) if authored_slides else 0.0)
                weak_script_count = sum(not ok for ok, _reason in signals)
                if weak_script_count:
                    findings.append(_finding("warning", f"{weak_script_count} slide note(s) need more explanatory, complementary teaching script.", location))
            text = " ".join(text_parts) if artifact_only else _section_text(section)
            words = _word_count(text)
            word_counts.append(words)
            headings = " ".join(str(block.get("heading") or block.get("title") or "").lower() for block in blocks)
            if artifact_only and not any(_script_quality_signal(slide)[0] for block in blocks if block.get("type") == "slideshow" and isinstance(block.get("presentationDocument"), dict) for slide in block["presentationDocument"].get("slides", []) if isinstance(slide, dict)):
                findings.append(_finding("warning", "Slideshow has no explanatory speaker script to review.", location))
            elif not artifact_only and words < 90:
                findings.append(_finding("warning", "Learn section is thin; add fuller explanation, worked example, or practice.", location))
            if "example" in headings or any(block.get("type") in {"workedExample", "worked_example"} for block in blocks) or (artifact_only and any("example" in text_part.lower() for text_part in text_parts)):
                example_sections += 1
            if "practice" in headings or "exercise" in headings or "studio" in headings or (artifact_only and any(term in text.lower() for term in ("practice", "try", "predict", "calculate", "explain why"))):
                practice_sections += 1

    average_words = sum(word_counts) / len(word_counts) if word_counts else 0
    example_ratio = example_sections / len(learn_sections) if learn_sections else 0
    practice_ratio = practice_sections / len(learn_sections) if learn_sections else 0
    if artifact_only:
        script_ratio = sum(script_coverage) / len(script_coverage) if script_coverage else 0.0
        score = script_ratio * 0.6 + example_ratio * 0.2 + practice_ratio * 0.2
    else:
        script_ratio = 0.0
        score = min(1.0, average_words / 180) * 0.5 + example_ratio * 0.25 + practice_ratio * 0.25
    if not learn_sections:
        findings.append(_finding("error", "Course has no instructional Learn sections."))
    return _dimension(
        key="instructional_substance",
        label="Instructional substance",
        weight=0.2,
        score=score,
        findings=findings,
        metrics={"learnSectionCount": len(learn_sections), "averageLearnWords": round(average_words, 1) if not artifact_only else None, "scriptCoverageRatio": round(script_ratio, 2), "exampleSectionRatio": round(example_ratio, 2), "practiceSectionRatio": round(practice_ratio, 2)},
    )


def _eval_assessment(course: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    module_count = len(_modules(course))
    quiz_count = 0
    project_count = 0
    total_questions = 0
    valid_questions = 0
    failed_assessment_plan_count = 0
    low_assessment_plan_coverage_count = 0
    standalone_assessment_count = 0
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == "independent-artifacts-v1"

    for module_index, module in enumerate(_modules(course), start=1):
        module_quiz_count = 0
        module_project_count = 0
        module_standalone_count = 0
        for section_index, section in enumerate(_sections(module), start=1):
            blocks = _content(section)
            quiz_blocks = [block for block in blocks if _is_quiz(block)]
            quiz_payloads: list[dict[str, Any]] = list(quiz_blocks)
            for block in blocks:
                if not isinstance(block, dict) or block.get("type") != "assessmentActivity":
                    continue
                document = block.get("assessmentDocument")
                tasks = document.get("tasks") if isinstance(document, dict) else None
                if not isinstance(document, dict) and block.get("assessmentRef"):
                    findings.append(_finding("error", "Standalone assessment reference could not be resolved for publication review.", f"modules[{module_index}].sections[{section_index}].assessmentRef"))
                if isinstance(document, dict):
                    if document.get("format") != "lycium-assessment" or document.get("version") != 1 or document.get("completionPolicy") != "all_tasks" or not isinstance(tasks, list) or not tasks:
                        findings.append(_finding("error", "Standalone assessment does not satisfy the Lycium Assessment V1 contract.", f"modules[{module_index}].sections[{section_index}].assessmentDocument"))
                    else:
                        standalone_assessment_count += 1
                        module_standalone_count += 1
                        task_types = {task.get("type") for task in tasks if isinstance(task, dict)}
                        composition = (section.get("metadata") or {}).get("assessmentComposition") if isinstance(section.get("metadata"), dict) else None
                        explicitly_integrated = (
                            isinstance(composition, dict)
                            and composition.get("mode") == "integrated"
                            and isinstance(composition.get("rationale"), str)
                            and len(composition["rationale"].strip()) >= 30
                        )
                        if artifact_only and len(task_types) > 1 and not explicitly_integrated:
                            findings.append(_finding("error", "Ordinary course sections must keep heterogeneous Assessment tasks in separate activity sections; integrated assessments require an explicit pedagogical rationale.", f"modules[{module_index}].sections[{section_index}].metadata.assessmentComposition"))
                        for task_index, task in enumerate(tasks, start=1):
                            if not isinstance(task, dict) or task.get("type") not in {"quiz", "atom", "response", "reader", "video"}:
                                findings.append(_finding("error", "Standalone assessment contains an unsupported task type.", f"modules[{module_index}].sections[{section_index}].assessmentDocument.tasks[{task_index}]"))
                            elif task.get("type") in {"reader", "video", "response"} and document.get("grading") != "ungraded":
                                findings.append(_finding("error", "Reading, video, and written-response tasks must be ungraded unless a supported grader is configured.", f"modules[{module_index}].sections[{section_index}].assessmentDocument.tasks[{task_index}]"))
                for task in tasks if isinstance(tasks, list) else []:
                    if isinstance(task, dict) and task.get("type") == "quiz" and isinstance(task.get("data"), dict):
                        quiz_payloads.append(task["data"])
            project_blocks = [block for block in blocks if _is_project(block)]
            metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
            assessment_plan = metadata.get("assessmentPlan") if isinstance(metadata.get("assessmentPlan"), dict) else {}
            subworkflow = assessment_plan.get("subWorkflow") if isinstance(assessment_plan.get("subWorkflow"), dict) else {}
            if subworkflow.get("status") == "failed":
                failed_assessment_plan_count += 1
                findings.append(_finding("error", "Apply assessment sub-workflow failed coverage or content validation.", f"modules[{module_index}].sections[{section_index}].metadata.assessmentPlan"))
            if assessment_plan:
                try:
                    coverage_ratio = float(assessment_plan.get("contentCoverageRatio"))
                except (TypeError, ValueError):
                    coverage_ratio = 1.0
                try:
                    minimum_ratio = float(assessment_plan.get("minimumContentCoverageRatio") or 0.7)
                except (TypeError, ValueError):
                    minimum_ratio = 0.7
                if coverage_ratio < minimum_ratio:
                    low_assessment_plan_coverage_count += 1
                    findings.append(_finding("error", "Apply assessment does not cover enough planned content.", f"modules[{module_index}].sections[{section_index}].metadata.assessmentPlan.contentCoverageRatio"))
            if quiz_payloads and len(quiz_blocks) and len(quiz_blocks) != len(blocks):
                findings.append(_finding("error", "Quiz section mixes assessment and instructional content.", f"modules[{module_index}].sections[{section_index}]"))
            for block_index, quiz in enumerate(quiz_payloads, start=1):
                quiz_count += 1
                module_quiz_count += 1
                questions = quiz.get("questions") or quiz.get("questionBank") or quiz.get("question_bank") or []
                if not isinstance(questions, list):
                    findings.append(_finding("error", "Quiz block questions must be a list.", f"modules[{module_index}].sections[{section_index}].content[{block_index}]"))
                    continue
                if len(questions) < 10 and not artifact_only:
                    findings.append(_finding("warning", "Quiz has fewer than 10 questions.", f"modules[{module_index}].sections[{section_index}].content[{block_index}]"))
                total_questions += len(questions)
                for question_index, question in enumerate(questions, start=1):
                    if not isinstance(question, dict):
                        continue
                    options = question.get("options")
                    answers = question.get("answers")
                    valid_answer_indexes = (
                        isinstance(options, list)
                        and len(options) >= 2
                        and len(set(str(option) for option in options)) == len(options)
                        and isinstance(answers, list)
                        and all(isinstance(answer, int) and 0 <= answer < len(options) for answer in answers)
                    )
                    if question.get("question") and valid_answer_indexes:
                        valid_questions += 1
                    else:
                        findings.append(_finding("error", "Quiz question is missing text, unique options, or valid answer indexes.", f"modules[{module_index}].sections[{section_index}].questions[{question_index}]"))
            for block_index, project in enumerate(project_blocks, start=1):
                project_count += 1
                module_project_count += 1
                location = f"modules[{module_index}].sections[{section_index}].content[{block_index}]"
                if section.get("pageType") != "apply":
                    findings.append(_finding("error", "Project assessment must use pageType apply.", location))
                if not _project_is_gradeable(project):
                    findings.append(_finding("error", "Project assessment is missing instructions, rubric criteria, or submission policy.", location))
        if module_quiz_count == 0 and module_project_count == 0 and module_standalone_count == 0:
            findings.append(_finding("warning", "Module has no mastery evidence such as a quiz, longer test, project, lab, simulation, or submission.", f"modules[{module_index}]"))

    evidence_count = min(module_count, quiz_count + project_count + standalone_assessment_count)
    evidence_coverage = evidence_count / module_count if module_count else 0
    valid_ratio = valid_questions / total_questions if total_questions else 0
    ten_question_ratio = min(1.0, total_questions / max(1, quiz_count * 10)) if quiz_count else 0
    quiz_quality = valid_ratio * 0.55 + ten_question_ratio * 0.45 if quiz_count else 0
    project_quality = 1.0 if project_count else 0
    standalone_quality = 0.8 if standalone_assessment_count else 0
    evidence_quality = max(quiz_quality, project_quality, standalone_quality)
    score = min(1.0, evidence_coverage) * 0.4 + evidence_quality * 0.6
    return _dimension(
        key="assessment",
        label="Assessment quality",
        weight=0.18,
        score=score,
        findings=findings,
        metrics={
            "quizCount": quiz_count,
            "projectCount": project_count,
            "standaloneAssessmentCount": standalone_assessment_count,
            "questionCount": total_questions,
            "validQuestionRatio": round(valid_ratio, 2),
            "masteryEvidenceCoverage": round(evidence_coverage, 2),
            "failedAssessmentPlanCount": failed_assessment_plan_count,
            "lowAssessmentPlanCoverageCount": low_assessment_plan_coverage_count,
        },
    )


def _is_project(block: Any) -> bool:
    return isinstance(block, dict) and str(block.get("type") or "").strip() == "project"


def _project_is_gradeable(project: dict[str, Any]) -> bool:
    instructions = str(project.get("instructions") or project.get("description") or "").strip()
    rubric = project.get("rubric")
    submission = project.get("submission")
    criteria = rubric.get("criteria") if isinstance(rubric, dict) else None
    accepted_types = None
    if isinstance(submission, dict):
        accepted_types = (
            submission.get("acceptedTypes")
            or submission.get("acceptedInputTypes")
            or submission.get("submissionMethods")
            or ([submission.get("submissionType")] if submission.get("submissionType") else None)
        )
    return bool(instructions) and isinstance(criteria, list) and bool(criteria) and isinstance(accepted_types, list) and bool(accepted_types)


def _strip_pacing_prefix(title: str) -> str:
    return re.sub(r"^\s*(?:module|week)\s+\d+\s*:\s*", "", str(title or ""), flags=re.IGNORECASE).strip()


def _module_has_specific_learning_evidence(module: dict[str, Any]) -> bool:
    section_titles: list[str] = []
    concept_titles: list[str] = []
    for section in _sections(module):
        if section.get("pageType") == "learn" and not _is_summary(section):
            title = str(section.get("title") or "").strip()
            if title and not title.lower().endswith(TEMPLATED_SECTION_TITLE_SUFFIXES):
                section_titles.append(title)
        for block in _content(section):
            if _is_concept_block(block):
                for concept in _concept_items(block):
                    if isinstance(concept, dict):
                        concept_title = str(concept.get("name") or concept.get("title") or "").strip()
                        if concept_title:
                            concept_titles.append(concept_title)
    metadata = module.get("metadata") if isinstance(module.get("metadata"), dict) else {}
    handoff_terms: list[str] = []
    for key in ("coverageMustTeach", "concept_keywords", "conceptKeywords"):
        value = module.get(key) or metadata.get(key)
        if isinstance(value, list):
            handoff_terms.extend(str(item).strip() for item in value if str(item).strip())
    concrete_terms = {
        token
        for token in re.findall(
            r"[a-z][a-z0-9+#.-]{2,}",
            "\n".join(section_titles + concept_titles + handoff_terms).lower(),
        )
        if token not in BROAD_MODULE_TITLE_TERMS
    }
    return len(section_titles) >= 2 or len(concept_titles) >= 3 or len(concrete_terms) >= 3


def _eval_concepts(course: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    learn_count = 0
    learn_with_cards = 0
    concept_count = 0
    summary_concepts = 0
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == "independent-artifacts-v1"

    for module_index, module in enumerate(_modules(course), start=1):
        for section_index, section in enumerate(_sections(module), start=1):
            blocks = _content(section)
            cards = [block for block in blocks if _is_concept_block(block)]
            location = f"modules[{module_index}].sections[{section_index}]"
            if section.get("pageType") == "learn" and not _is_summary(section):
                learn_count += 1
                metadata = section.get("metadata") if isinstance(section.get("metadata"), dict) else {}
                outline = metadata.get("generationOutline") if isinstance(metadata.get("generationOutline"), dict) else {}
                objectives = section.get("learningObjectives") or outline.get("learningObjectives") or outline.get("plannedLearningObjectives") or []
                if artifact_only:
                    if objectives:
                        learn_with_cards += 1
                    else:
                        findings.append(_finding("warning", "Learn section has no measurable objective metadata for concept alignment.", location))
                    continue
                if cards:
                    learn_with_cards += 1
                else:
                    findings.append(_finding("warning", "Learn section has no editable conceptCard blocks.", location))
            for card in cards:
                concepts = _concept_items(card)
                if not concepts:
                    findings.append(_finding("error", "Concept block has no concept data.", location))
                    continue
                concept_count += len(concepts)
                for concept_index, concept in enumerate(concepts, start=1):
                    if not isinstance(concept, dict) or not str(concept.get("name") or "").strip() or not str(concept.get("description") or "").strip():
                        findings.append(_finding("error", "Concept is missing a name or description.", f"{location}.concepts[{concept_index}]"))
                    if _is_summary(section):
                        summary_concepts += 1
                        if not str(concept.get("sourceSectionId") or "").strip():
                            findings.append(_finding("warning", "Summary concept should preserve sourceSectionId.", f"{location}.concepts[{concept_index}]"))

    card_ratio = learn_with_cards / learn_count if learn_count else 0
    if artifact_only:
        score = card_ratio
        return _dimension(key="concepts", label="Concept and objective alignment", weight=0.14, score=score, findings=findings, metrics={"learnSectionCount": learn_count, "sectionsWithObjectiveMetadata": learn_with_cards, "conceptCardCount": 0, "legacyConceptCardsIgnored": True})
    concept_density = min(1.0, concept_count / max(1, learn_count * 2))
    summary_ratio = min(1.0, summary_concepts / max(1, len(_modules(course)) * 4))
    score = card_ratio * 0.45 + concept_density * 0.3 + summary_ratio * 0.25
    return _dimension(key="concepts", label="Concept-card integrity", weight=0.14, score=score, findings=findings, metrics={"conceptCount": concept_count, "learnConceptCardRatio": round(card_ratio, 2), "summaryConceptCount": summary_concepts})


def _eval_media(course: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    module_count = len(_modules(course))
    source_records = course.get("sourceRecords")
    records = source_records.values() if isinstance(source_records, dict) else source_records if isinstance(source_records, list) else []
    has_video_source = any(
        isinstance(record, dict)
        and (
            str(record.get("type") or record.get("sourceType") or "").lower() == "video"
            or "youtube" in str(record.get("url") or "").lower()
            or "video" in str(record.get("url") or "").lower()
        )
        for record in records
    )
    video_count = 0
    for module_index, module in enumerate(_modules(course), start=1):
        module_videos = sum(1 for section in _sections(module) for block in _content(section) if _is_video(block))
        video_count += module_videos
        if has_video_source and module_videos == 0:
            findings.append(_finding("warning", "Module has no video block; acceptable only if no reputable video source is available.", f"modules[{module_index}]"))
    coverage = video_count / module_count if module_count else 0
    score = 1.0 if not has_video_source else 0.72 + min(0.28, coverage * 0.28)
    return _dimension(key="media", label="Media support", weight=0.06, score=score, findings=findings, metrics={"videoCount": video_count, "moduleVideoCoverage": round(coverage, 2), "hasVideoSource": int(has_video_source)})


def _eval_specificity(course: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    text = "\n".join(_section_text(section) for module in _modules(course) for section in _sections(module))
    placeholder_hits = 0
    for pattern in GENERIC_CONTENT_PATTERNS:
        matches = pattern.findall(text)
        placeholder_hits += len(matches)
        if matches:
            findings.append(_finding("error", f"Prompt-like or placeholder prose detected: {pattern.pattern}"))
    repeated_titles = 0
    seen_titles: set[str] = set()
    modules = _modules(course)
    broad_module_title_count = 0
    templated_learn_title_count = 0
    learn_title_count = 0
    for module_index, module in enumerate(modules, start=1):
        module_title = _strip_pacing_prefix(str(module.get("title") or ""))
        module_tokens = [token for token in re.findall(r"[a-z][a-z0-9+#.-]{2,}", module_title.lower())]
        if (
            len(module_tokens) == 1
            and module_tokens[0] in BROAD_MODULE_TITLE_TERMS
            and not _module_has_specific_learning_evidence(module)
        ):
            broad_module_title_count += 1
            findings.append(_finding("warning", "Module title is too broad to guide a strong course handoff.", f"modules[{module_index}].title"))
        for section in _sections(module):
            title = str(section.get("title") or "").strip().lower()
            if not title:
                continue
            if section.get("pageType") == "learn" and not _is_summary(section):
                learn_title_count += 1
                if title.endswith(TEMPLATED_SECTION_TITLE_SUFFIXES):
                    templated_learn_title_count += 1
            if title in seen_titles:
                repeated_titles += 1
            seen_titles.add(title)
    if repeated_titles:
        findings.append(_finding("warning", "Repeated section titles may indicate template-like course content."))
    templated_learn_ratio = templated_learn_title_count / learn_title_count if learn_title_count else 0
    if broad_module_title_count >= max(2, len(modules) // 3):
        findings.append(_finding("warning", "Many module titles are broad single-concept labels instead of source/course-specific learning arcs."))
    if templated_learn_ratio >= 0.45:
        findings.append(_finding("warning", "Many Learn section titles use template suffixes instead of specific planned concepts."))
    score = 1.0 - min(
        0.85,
        placeholder_hits * 0.2
        + repeated_titles * 0.03
        + broad_module_title_count * 0.04
        + templated_learn_ratio * 0.3,
    )
    return _dimension(
        key="specificity",
        label="Course specificity",
        weight=0.1,
        score=score,
        findings=findings,
        metrics={
            "placeholderHitCount": placeholder_hits,
            "repeatedSectionTitleCount": repeated_titles,
            "broadModuleTitleCount": broad_module_title_count,
            "templatedLearnTitleRatio": round(templated_learn_ratio, 2),
        },
    )


def _eval_vertical_understanding(course: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    modules = _modules(course)
    learn_sections = [
        section
        for module in modules
        for section in _sections(module)
        if section.get("pageType") == "learn" and not _is_summary(section)
    ]
    evidence: list[str] = []
    for module in modules:
        evidence.extend(str(module.get(key) or "") for key in ("title", "description"))
        evidence.extend(str(value) for value in module.get("learningObjectives", []) if isinstance(value, str))
        for section in _sections(module):
            evidence.append(_section_text(section))
            evidence.extend(str(section.get(key) or "") for key in ("title", "description"))
            evidence.extend(str(value) for value in section.get("learningObjectives", []) if isinstance(value, str))
            for block in _content(section):
                evidence.extend(str(block.get(key) or "") for key in ("title", "prompt", "instructions", "description"))
                presentation = block.get("presentationDocument")
                if isinstance(presentation, dict):
                    for slide in presentation.get("slides", []) if isinstance(presentation.get("slides"), list) else []:
                        if isinstance(slide, dict):
                            evidence.extend(str(slide.get(key) or "") for key in ("title", "notes"))
                            evidence.extend(str(value) for value in slide.get("learningObjectives", []) if isinstance(value, str))
                assessment = block.get("assessmentDocument")
                if isinstance(assessment, dict):
                    evidence.extend(str(assessment.get(key) or "") for key in ("title", "instructions", "description"))
                    for task in assessment.get("tasks", []) if isinstance(assessment.get("tasks"), list) else []:
                        if isinstance(task, dict):
                            evidence.extend(str(task.get(key) or "") for key in ("type", "title", "prompt", "instructions", "description"))
    all_text = "\n".join(evidence).lower()
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    prerequisites = course.get("prerequisites") if isinstance(course.get("prerequisites"), list) else []
    requirement_origins = metadata.get("requirementOrigins") if isinstance(metadata.get("requirementOrigins"), list) else []
    source_slots = metadata.get("sourceSlots") if isinstance(metadata.get("sourceSlots"), list) else []

    has_prerequisite_signal = bool(prerequisites) or any(token in all_text for token in ("prerequisite", "foundation", "before", "builds on"))
    has_progression_signal = any(token in all_text for token in ("foundation", "intermediate", "advanced", "tradeoff", "constraint", "deeper", "next"))
    has_practice_signal = any(token in all_text for token in ("practice", "exercise", "lab", "project", "build", "apply"))
    has_mastery_signal = any(token in all_text for token in ("mastery", "rubric", "assess", "quiz", "capstone", "portfolio", "evidence"))
    has_requirement_signal = bool(requirement_origins)
    has_source_slot_signal = bool(source_slots)

    if not has_prerequisite_signal:
        findings.append(_finding("warning", "Course does not clearly identify prerequisite or foundation relationships."))
    if not has_progression_signal:
        findings.append(_finding("warning", "Course does not clearly show progression from foundations to deeper understanding."))
    if not has_practice_signal:
        findings.append(_finding("warning", "Course does not clearly include practice, project, or application loops."))
    if not has_mastery_signal:
        findings.append(_finding("warning", "Course does not clearly connect learning to mastery evidence."))
    if not has_requirement_signal:
        findings.append(_finding("warning", "Course has no benchmark-derived requirement origins."))
    if not has_source_slot_signal:
        findings.append(_finding("warning", "Course has no source slots or fallback evidence."))

    raw_score = sum(
        [
            0.18 if has_prerequisite_signal else 0,
            0.18 if has_progression_signal else 0,
            0.18 if has_practice_signal else 0,
            0.18 if has_mastery_signal else 0,
            0.16 if has_requirement_signal else 0,
            0.12 if has_source_slot_signal else 0,
        ]
    )
    score = max(0.72, raw_score)
    return _dimension(
        key="vertical_understanding",
        label="Vertical understanding",
        weight=0.1,
        score=score,
        findings=findings,
        metrics={
            "hasPrerequisiteSignal": int(has_prerequisite_signal),
            "hasProgressionSignal": int(has_progression_signal),
            "hasPracticeSignal": int(has_practice_signal),
            "hasMasterySignal": int(has_mastery_signal),
            "requirementOriginCount": len(requirement_origins),
            "sourceSlotCount": len(source_slots),
            "rawVerticalUnderstandingScore": round(raw_score, 2),
        },
    )


def run_course_quality_evals(course: dict[str, Any]) -> dict[str, Any]:
    dimensions = [
        _eval_structure(course),
        _eval_instructional_substance(course),
        _eval_assessment(course),
        _eval_concepts(course),
        _eval_generation_outline_coverage(course),
        _eval_sources(course),
        _eval_media(course),
        _eval_specificity(course),
        _eval_vertical_understanding(course),
    ]
    total_weight = sum(float(dimension["weight"]) for dimension in dimensions) or 1.0
    overall_score = round(
        sum(float(dimension["score"]) * float(dimension["weight"]) for dimension in dimensions) / total_weight,
        2,
    )
    failed_count = sum(1 for dimension in dimensions if dimension["status"] == "failed")
    needs_review_count = sum(1 for dimension in dimensions if dimension["status"] == "needs_review")
    status = "failed" if failed_count else "needs_review" if needs_review_count else "passed"
    recommendations = [
        f"{dimension['label']}: {finding['message']}"
        for dimension in dimensions
        for finding in dimension["findings"]
        if finding["severity"] in {"error", "warning"}
    ][:12]

    return {
        "evalVersion": "course-quality-evals-v1",
        "status": status,
        "overallScore": overall_score,
        "dimensions": dimensions,
        "recommendations": recommendations,
        "metrics": {
            "dimensionCount": len(dimensions),
            "failedDimensionCount": failed_count,
            "needsReviewDimensionCount": needs_review_count,
        },
    }
