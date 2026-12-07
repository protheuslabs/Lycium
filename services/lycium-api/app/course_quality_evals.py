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

from app.course_quality_evals_finding import (
    EvalSeverity,
    GENERIC_CONTENT_PATTERNS,
    OUTLINE_GENERIC_CONCEPTS,
    BROAD_MODULE_TITLE_TERMS,
    TEMPLATED_SECTION_TITLE_SUFFIXES,
    _finding,
    _script_quality_signal,
    _dimension,
    _eval_structure,
    _eval_instructional_substance,
    _eval_assessment,
    _is_project,
    _project_is_gradeable,
)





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
