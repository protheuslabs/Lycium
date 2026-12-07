from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.course_agent_contract import ARTIFACT_ONLY_COMPOSITION, validate_course_contract
from app.course_generation_gates import COURSE_GENERATION_GATE_NAMES
from app.course_generation_source_coverage import has_unverified_submitted_source_coverage
from app.course_source_integrity import assess_course_source_integrity
from app.course_taxonomy import validate_course_taxonomy
from app.course_quality_evals import run_course_quality_evals
from app.course_structure import (
    content_blocks as _content,
    is_concept_block as _is_concept_block,
    is_quiz_block as _is_quiz_block,
    is_summary_section as _is_summary_section,
    is_video_block as _is_video_block,
    modules as _modules,
    question_count as _question_count,
    section_text as _section_text,
    sections as _sections,
    source_ids as _source_ids,
    source_record_count as _source_record_count,
)

from app.course_generation_workflow_GateIssue import (
    WORKFLOW_VERSION,
    GateStatus,
    IssueSeverity,
    GateIssue,
    GateResult,
    CourseGenerationWorkflowReport,
    PLACEHOLDER_PATTERNS,
    _now,
    _status,
    _gate,
    _issue,
    _gate_intake,
    _gate_source_corpus_preflight,
    _gate_benchmark_intake,
    _gate_requirement_extraction,
    _gate_commonality_analysis,
    _gate_source_analysis,
    _gate_source_enrichment,
    _gate_classification,
    _gate_scope,
    _gate_module_structure,
)




def _gate_section_structure(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == ARTIFACT_ONLY_COMPOSITION
    for module_index, module in enumerate(_modules(course), start=1):
        sections = _sections(module)
        learn_count = sum(1 for section in sections if section.get("pageType") == "learn")
        apply_count = sum(1 for section in sections if section.get("pageType") == "apply")
        if learn_count == 0:
            issues.append(_issue("error", "Module must include at least one Learn section.", f"modules[{module_index}]"))
        if apply_count == 0:
            issues.append(_issue("warning", "Module should include at least one Apply section.", f"modules[{module_index}]"))
        for section_index, section in enumerate(sections, start=1):
            location = f"modules[{module_index}].sections[{section_index}]"
            blocks = _content(section)
            if not blocks:
                issues.append(_issue("error", "Section content must not be empty.", location))
            if artifact_only:
                expected = "slideshow" if section.get("pageType") == "learn" else "assessmentActivity"
                if len(blocks) != 1 or blocks[0].get("type") != expected:
                    issues.append(_issue("error", f"New sections must contain exactly one {expected} artifact reference.", location))
                continue
            has_quiz = any(_is_quiz_block(block) for block in blocks)
            if has_quiz and any(not _is_quiz_block(block) for block in blocks):
                issues.append(_issue("error", "Quiz sections must not mix quiz blocks with instructional content.", location))
            if has_quiz and section.get("pageType") != "apply":
                issues.append(_issue("error", "Quiz sections must use pageType apply.", location))
            has_project = any(_is_project_block(block) for block in blocks)
            if has_project and section.get("pageType") != "apply":
                issues.append(_issue("error", "Project, lab, simulation, and submission sections must use pageType apply.", location))
    return _gate("section_structure", "Learn/Apply sections, quiz separation, and applied-evidence placement were checked.", issues)


def _gate_content_draft(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == ARTIFACT_ONLY_COMPOSITION
    for module_index, module in enumerate(_modules(course), start=1):
        for section_index, section in enumerate(_sections(module), start=1):
            location = f"modules[{module_index}].sections[{section_index}]"
            blocks = _content(section)
            if artifact_only:
                text_parts = []
                for block in blocks:
                    document = block.get("presentationDocument") if block.get("type") == "slideshow" else None
                    for slide in document.get("slides", []) if isinstance(document, dict) else []:
                        if isinstance(slide, dict):
                            text_parts.append(str(slide.get("notes") or ""))
                            text_parts.extend(str(obj.get(key) or "") for obj in slide.get("objects", []) if isinstance(obj, dict) for key in ("text", "value", "latex"))
                text = " ".join(text_parts)
            else:
                text = _section_text(section)
            if section.get("pageType") == "learn" and not _is_summary_section(section):
                if not artifact_only and not any(_is_concept_block(block) for block in blocks):
                    issues.append(_issue("warning", "Learn sections should include editable conceptCard blocks.", location))
                if artifact_only and not any(str(slide.get("notes") or "").strip() for block in blocks if block.get("type") == "slideshow" and isinstance(block.get("presentationDocument"), dict) for slide in block["presentationDocument"].get("slides", []) if isinstance(slide, dict)):
                    issues.append(_issue("warning", "Slideshow has no substantive speaker script available for review.", location))
                if not artifact_only and len(text.split()) < 40:
                    issues.append(_issue("warning", "Learn section appears thin; add direct explanation, example, or practice.", location))
            for pattern in PLACEHOLDER_PATTERNS:
                if pattern.search(text):
                    issues.append(_issue("error", f"Placeholder or model-instruction prose detected: {pattern.pattern}", location))
                    break
    return _gate("content_draft", "Instructional content was checked for learner-facing substance and placeholder prose.", issues)


def _gate_assessment(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
    quiz_count = 0
    project_count = 0
    artifact_count = 0
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == ARTIFACT_ONLY_COMPOSITION
    for module_index, module in enumerate(_modules(course), start=1):
        module_quiz_count = 0
        module_project_count = 0
        for section_index, section in enumerate(_sections(module), start=1):
            for block_index, block in enumerate(_content(section), start=1):
                if _is_quiz_block(block):
                    quiz_count += 1
                    module_quiz_count += 1
                    question_count = _question_count(block)
                    if question_count == 0:
                        issues.append(_issue("error", "Quiz or exam block must include questions.", f"modules[{module_index}].sections[{section_index}].content[{block_index}]"))
                    elif question_count < 10:
                        issues.append(_issue("warning", "Quiz or exam block has fewer than 10 questions.", f"modules[{module_index}].sections[{section_index}].content[{block_index}]"))
                elif _is_project_block(block):
                    project_count += 1
                    module_project_count += 1
                elif isinstance(block, dict) and block.get("type") == "assessmentActivity":
                    document = block.get("assessmentDocument")
                    if not isinstance(document, dict) or document.get("format") != "lycium-assessment" or document.get("version") != 1 or not isinstance(document.get("tasks"), list) or not document["tasks"]:
                        issues.append(_issue("error", "Assessment artifact must contain a valid Assessment V1 document for content review.", f"modules[{module_index}].sections[{section_index}].content[{block_index}]"))
                    else:
                        artifact_count += 1
                        module_quiz_count += 1
                        for task_index, task in enumerate(document["tasks"], start=1):
                            if not isinstance(task, dict) or task.get("type") not in {"quiz", "atom", "response", "reader", "video"}:
                                issues.append(_issue("error", "Assessment artifact contains an unsupported task.", f"modules[{module_index}].sections[{section_index}].tasks[{task_index}]"))
                            if isinstance(task, dict) and task.get("type") in {"response", "reader", "video"} and document.get("grading") != "ungraded":
                                issues.append(_issue("error", "Response, reading, and video tasks must remain ungraded unless supported deterministic grading is configured.", f"modules[{module_index}].sections[{section_index}].tasks[{task_index}]"))
        if module_quiz_count == 0 and module_project_count == 0 and not artifact_only:
            issues.append(_issue("warning", "Module should include mastery evidence such as a quiz, longer test, project, lab, simulation, or rubric-graded submission.", f"modules[{module_index}]"))
    return _gate(
        "assessment",
        "Mastery evidence was checked across quizzes, longer tests, projects, labs, simulations, and submissions.",
        issues,
        {"quizCount": quiz_count, "projectCount": project_count, "assessmentArtifactCount": artifact_count},
    )


def _is_project_block(block: Any) -> bool:
    return isinstance(block, dict) and str(block.get("type") or "").strip() == "project"


def _has_nonempty_text(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _project_has_rubric(project: dict[str, Any]) -> bool:
    rubric = project.get("rubric")
    if isinstance(rubric, dict):
        criteria = rubric.get("criteria")
        return isinstance(criteria, list) and bool(criteria)
    return False


def _project_has_submission_policy(project: dict[str, Any]) -> bool:
    submission = project.get("submission")
    if not isinstance(submission, dict):
        return False
    accepted_types = submission.get("acceptedTypes") or submission.get("acceptedInputTypes")
    return isinstance(accepted_types, list) and bool(accepted_types)


def _project_has_grader_workflow(project: dict[str, Any]) -> bool:
    workflow = project.get("graderWorkflow")
    return isinstance(workflow, dict) and bool(workflow)


def _gate_projects(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
    project_count = 0
    rubric_count = 0
    submission_policy_count = 0
    grader_workflow_count = 0
    for module_index, module in enumerate(_modules(course), start=1):
        for section_index, section in enumerate(_sections(module), start=1):
            for block_index, block in enumerate(_content(section), start=1):
                if not _is_project_block(block):
                    continue
                project = block
                project_count += 1
                location = f"modules[{module_index}].sections[{section_index}].content[{block_index}]"
                if section.get("pageType") != "apply":
                    issues.append(_issue("error", "Project blocks must live in Apply sections.", location))
                if not _has_nonempty_text(project.get("instructions") or project.get("description")):
                    issues.append(_issue("error", "Project block must include learner-facing instructions.", location))
                required_evidence = project.get("requiredEvidence")
                if not isinstance(required_evidence, list) or not required_evidence:
                    issues.append(_issue("warning", "Project block should list required evidence artifacts.", location))
                if _project_has_rubric(project):
                    rubric_count += 1
                else:
                    issues.append(_issue("error", "Project block must include a rubric with criteria.", location))
                if _project_has_submission_policy(project):
                    submission_policy_count += 1
                else:
                    issues.append(_issue("error", "Project block must include a submission policy with accepted input types.", location))
                if _project_has_grader_workflow(project):
                    grader_workflow_count += 1
                else:
                    issues.append(_issue("warning", "Project block should include grader workflow metadata.", location))
    return _gate(
        "projects",
        "Applied project, lab, simulation, and submission blocks were checked for rubric-gradeable structure.",
        issues,
        {
            "projectCount": project_count,
            "rubricCount": rubric_count,
            "submissionPolicyCount": submission_policy_count,
            "graderWorkflowCount": grader_workflow_count,
        },
    )


def _gate_media(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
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
        module_video_count = sum(1 for section in _sections(module) for block in _content(section) if _is_video_block(block))
        video_count += module_video_count
        if has_video_source and module_video_count == 0:
            issues.append(_issue("warning", "Module should include at least one source-backed video when reputable video material is available.", f"modules[{module_index}]"))
    return _gate("media", "Video coverage was checked as a tunable course-production minimum.", issues, {"videoCount": video_count, "hasVideoSource": int(has_video_source)})


def _gate_summary(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
    artifact_only = (course.get("metadata") or {}).get("contentComposition") == ARTIFACT_ONLY_COMPOSITION
    summary_count = 0
    for module_index, module in enumerate(_modules(course), start=1):
        summaries = [section for section in _sections(module) if _is_summary_section(section)]
        summary_count += len(summaries)
        if not summaries and not artifact_only:
            issues.append(_issue("error", "Module must include a summary/concept review section.", f"modules[{module_index}]"))
        for summary_index, summary in enumerate(summaries, start=1):
            if not artifact_only and not any(_is_concept_block(block) for block in _content(summary)):
                issues.append(_issue("error", "Summary section must include editable conceptCard blocks.", f"modules[{module_index}].summary[{summary_index}]"))
    return _gate("summary", "Module summary/concept review sections were checked.", issues, {"summaryCount": summary_count})


def _gate_validation(course: dict[str, Any]) -> GateResult:
    issues = [_issue("error", error) for error in validate_course_contract(course)]
    return _gate("validation", "Shared course contract validation was run.", issues, {"contractErrorCount": len(issues)})


def _gate_quality_eval(course: dict[str, Any]) -> GateResult:
    evals = run_course_quality_evals(course)
    issues: list[GateIssue] = []
    for dimension in evals["dimensions"]:
        if dimension["status"] == "failed":
            issues.append(_issue("error", f"{dimension['label']} failed with score {dimension['score']}."))
        elif dimension["status"] == "needs_review":
            issues.append(_issue("warning", f"{dimension['label']} needs review with score {dimension['score']}."))
    return _gate(
        "quality_eval",
        "Deterministic course-quality eval dimensions were scored.",
        issues,
        {
            "overallScore": evals["overallScore"],
            "status": evals["status"],
            "dimensionCount": evals["metrics"]["dimensionCount"],
            "failedDimensionCount": evals["metrics"]["failedDimensionCount"],
            "needsReviewDimensionCount": evals["metrics"]["needsReviewDimensionCount"],
        },
    )


PUBLISH_CRITICAL_GATES = {
    "source_analysis",
    "content_draft",
    "assessment",
    "validation",
}


def _blocking_source_gaps(course: dict[str, Any]) -> list[dict[str, Any]]:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    gaps = metadata.get("sourceGaps")
    return [
        gap
        for gap in gaps
        if isinstance(gap, dict) and str(gap.get("severity") or "").strip() == "blocking"
    ] if isinstance(gaps, list) else []


def _active_generation_in_progress(metadata: dict[str, Any]) -> bool:
    active_plan = metadata.get("activeGenerationPlan") if isinstance(metadata.get("activeGenerationPlan"), dict) else {}
    if not active_plan:
        return False
    status = str(active_plan.get("status") or "").strip()
    if status == "complete":
        return False
    generation_plan = metadata.get("generationPlan") if isinstance(metadata.get("generationPlan"), dict) else {}
    batches = active_plan.get("batches")
    batch_statuses = {
        str(batch.get("status") or "").strip()
        for batch in batches
        if isinstance(batch, dict)
    } if isinstance(batches, list) else set()
    return (
        status == "partially_generated"
        or "generated" in batch_statuses
        or str(generation_plan.get("activeGenerationMode") or "").strip() == "module_batches"
    )


def _gate_review_publish(gates: list[GateResult], course: dict[str, Any]) -> GateResult:
    failed_gate_names = [gate.gate for gate in gates if gate.status == "failed"]
    critical_review_gates = [
        gate.gate
        for gate in gates
        if gate.gate in PUBLISH_CRITICAL_GATES and gate.status != "passed"
    ]
    blocking_source_gaps = _blocking_source_gaps(course)
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    metadata_status = str(metadata.get("status") or "").strip()
    active_generation_in_progress = _active_generation_in_progress(metadata)
    issues = [_issue("error", f"Failed gates must be resolved before publish: {', '.join(failed_gate_names)}.")] if failed_gate_names else []
    if critical_review_gates:
        issues.append(
            _issue(
                "error",
                "Publish-critical gates must pass before publish: "
                + ", ".join(critical_review_gates)
                + ".",
            )
        )
    if metadata_status == "needs_sources" or blocking_source_gaps:
        issues.append(
            _issue(
                "error",
                "Course has blocking source gaps and must remain a needs_sources draft until source coverage is resolved.",
                "metadata.sourceGaps",
            )
        )
    if active_generation_in_progress:
        issues.append(
            _issue(
                "error",
                "Active generation must complete all planned module batches before review or publish.",
                "metadata.activeGenerationPlan.status",
            )
        )
    return _gate(
        "review_publish",
        "Workflow gate status was summarized for review/publish readiness.",
        issues,
        {
            "failedGateCount": len(failed_gate_names),
            "criticalGateBlockerCount": len(critical_review_gates),
            "blockingSourceGapCount": len(blocking_source_gaps),
            "activeGenerationComplete": int(not active_generation_in_progress),
        },
    )


_COURSE_GATE_RUNNERS = {
    "intake": _gate_intake,
    "source_corpus_preflight": _gate_source_corpus_preflight,
    "benchmark_intake": _gate_benchmark_intake,
    "requirement_extraction": _gate_requirement_extraction,
    "commonality_analysis": _gate_commonality_analysis,
    "source_analysis": _gate_source_analysis,
    "source_enrichment": _gate_source_enrichment,
    "classification": _gate_classification,
    "scope": _gate_scope,
    "module_structure": _gate_module_structure,
    "section_structure": _gate_section_structure,
    "content_draft": _gate_content_draft,
    "assessment": _gate_assessment,
    "projects": _gate_projects,
    "media": _gate_media,
    "summary": _gate_summary,
    "validation": _gate_validation,
    "quality_eval": _gate_quality_eval,
}


def run_course_generation_workflow(course: dict[str, Any]) -> CourseGenerationWorkflowReport:
    gates = [_COURSE_GATE_RUNNERS[gate_name](course) for gate_name in COURSE_GENERATION_GATE_NAMES if gate_name != "review_publish"]
    gates.append(_gate_review_publish(gates, course))

    failed_count = sum(1 for gate in gates if gate.status == "failed")
    review_count = sum(1 for gate in gates if gate.status == "needs_review")
    status: GateStatus = "failed" if failed_count else "needs_review" if review_count else "passed"

    return CourseGenerationWorkflowReport(
        status=status,
        checkedAt=_now(),
        gates=gates,
        metrics={
            "gateCount": len(gates),
            "passedGateCount": sum(1 for gate in gates if gate.status == "passed"),
            "needsReviewGateCount": review_count,
            "failedGateCount": failed_count,
        },
    )
