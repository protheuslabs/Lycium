from __future__ import annotations
import re
from datetime import UTC, datetime
from typing import Any, Literal
from pydantic import BaseModel, Field
from app.course_agent_contract import ARTIFACT_ONLY_COMPOSITION, validate_course_contract
from app.course_generation_source_coverage import has_unverified_submitted_source_coverage
from app.course_source_integrity import assess_course_source_integrity
from app.course_taxonomy import validate_course_taxonomy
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


WORKFLOW_VERSION = "course-generation-workflow-v1"

GateStatus = Literal["passed", "needs_review", "failed"]
IssueSeverity = Literal["warning", "error"]


class GateIssue(BaseModel):
    severity: IssueSeverity
    message: str
    location: str | None = None


class GateResult(BaseModel):
    gate: str
    status: GateStatus
    summary: str
    artifacts: dict[str, Any] = Field(default_factory=dict)
    issues: list[GateIssue] = Field(default_factory=list)


class CourseGenerationWorkflowReport(BaseModel):
    workflowVersion: str = WORKFLOW_VERSION
    status: GateStatus
    checkedAt: str
    gates: list[GateResult]
    metrics: dict[str, int | float] = Field(default_factory=dict)


PLACEHOLDER_PATTERNS = [
    re.compile(pattern, re.IGNORECASE)
    for pattern in [
        r"\bthe model should\b",
        r"\bthe agent should\b",
        r"\bwrite (?:a|the) lesson\b",
        r"\bgenerate (?:instructional )?content\b",
        r"\bcontent goes here\b",
        r"\btodo\b",
        r"\bplaceholder\b",
        r"\blearners (?:define|study|will learn)\b",
        r"\bstudents should connect\b",
        r"\bthis lesson supports the module objective\b",
    ]
]


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _status(issues: list[GateIssue]) -> GateStatus:
    if any(issue.severity == "error" for issue in issues):
        return "failed"
    return "needs_review" if issues else "passed"


def _gate(gate: str, summary: str, issues: list[GateIssue] | None = None, artifacts: dict[str, Any] | None = None) -> GateResult:
    issue_list = issues or []
    return GateResult(
        gate=gate,
        status=_status(issue_list),
        summary=summary,
        artifacts=artifacts or {},
        issues=issue_list,
    )


def _issue(severity: IssueSeverity, message: str, location: str | None = None) -> GateIssue:
    return GateIssue(severity=severity, message=message, location=location)


def _gate_intake(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
    if not str(course.get("title") or "").strip():
        issues.append(_issue("error", "Course title is required.", "title"))
    if not str(course.get("shortDescription") or "").strip():
        issues.append(_issue("warning", "Course should include a shortDescription for catalog cards.", "shortDescription"))
    if not str(course.get("difficultyLevel") or "").strip():
        issues.append(_issue("warning", "Course should include a difficultyLevel.", "difficultyLevel"))
    return _gate("intake", "Course identity and learner-facing catalog metadata are present.", issues)


def _gate_source_corpus_preflight(course: dict[str, Any]) -> GateResult:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    synthesis = metadata.get("sourceCorpusSynthesis") if isinstance(metadata.get("sourceCorpusSynthesis"), dict) else {}
    metrics = synthesis.get("metrics") if isinstance(synthesis.get("metrics"), dict) else {}
    submitted_count = int(metrics.get("submittedSourceCount") or 0)
    included_count = int(metrics.get("includedSourceCount") or 0)
    excluded_count = int(metrics.get("excludedSourceCount") or 0)
    issues: list[GateIssue] = []

    if not synthesis and _source_record_count(course) > 0:
        issues.append(_issue("warning", "Course has source records but no source corpus preflight evidence.", "metadata.sourceCorpusSynthesis"))
    if submitted_count > 0 and included_count == 0:
        issues.append(_issue("warning", "No submitted sources passed relevance preflight.", "metadata.sourceCorpusSynthesis.includedSources"))

    return _gate(
        "source_corpus_preflight",
        "Submitted sources were checked for relevance to the course prompt.",
        issues,
        {
            "submittedSourceCount": submitted_count,
            "includedSourceCount": included_count,
            "excludedSourceCount": excluded_count,
        },
    )


def _gate_benchmark_intake(course: dict[str, Any]) -> GateResult:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    benchmarks = metadata.get("curriculumBenchmarks")
    issues: list[GateIssue] = []
    benchmark_count = len(benchmarks) if isinstance(benchmarks, list) else 0
    if benchmark_count == 0:
        issues.append(_issue("warning", "Course has no curriculum benchmark records.", "metadata.curriculumBenchmarks"))
    return _gate(
        "benchmark_intake",
        "Curriculum benchmark records were checked.",
        issues,
        {"benchmarkCount": benchmark_count},
    )


def _gate_requirement_extraction(course: dict[str, Any]) -> GateResult:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    origins = metadata.get("requirementOrigins")
    benchmarks = metadata.get("curriculumBenchmarks")
    requirement_count = 0
    if isinstance(origins, list):
        requirement_count = len(origins)
    elif isinstance(benchmarks, list):
        for benchmark in benchmarks:
            if isinstance(benchmark, dict) and isinstance(benchmark.get("extractedRequirements"), list):
                requirement_count += len(benchmark["extractedRequirements"])
    issues: list[GateIssue] = []
    if requirement_count == 0:
        issues.append(_issue("warning", "No benchmark-derived requirements were extracted.", "metadata.requirementOrigins"))
    return _gate(
        "requirement_extraction",
        "Benchmark-derived requirements and origins were inspected.",
        issues,
        {"requirementOriginCount": requirement_count},
    )


def _gate_commonality_analysis(course: dict[str, Any]) -> GateResult:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    parity = metadata.get("courseParityProfile") if isinstance(metadata.get("courseParityProfile"), dict) else {}
    source_slots = metadata.get("sourceSlots") if isinstance(metadata.get("sourceSlots"), list) else []
    concept_coverage = metadata.get("conceptSourceCoverageMap") if isinstance(metadata.get("conceptSourceCoverageMap"), list) else []
    required_topics = parity.get("commonRequiredTopics") if isinstance(parity.get("commonRequiredTopics"), list) else []
    issues: list[GateIssue] = []
    if not required_topics:
        issues.append(_issue("warning", "No common required topics were identified.", "metadata.courseParityProfile.commonRequiredTopics"))
    if required_topics and not source_slots:
        issues.append(_issue("warning", "Required topics should have source slots with fallback policy.", "metadata.sourceSlots"))
    return _gate(
        "commonality_analysis",
        "Required, optional, and fallback-source coverage were checked.",
        issues,
        {"requiredTopicCount": len(required_topics), "sourceSlotCount": len(source_slots), "conceptCoverageCount": len(concept_coverage)},
    )


def _gate_source_analysis(course: dict[str, Any]) -> GateResult:
    referenced = set(_source_ids(course))
    for module in _modules(course):
        referenced.update(_source_ids(module))
        for section in _sections(module):
            referenced.update(_source_ids(section))
            for block in _content(section):
                referenced.update(_source_ids(block))

    issues: list[GateIssue] = []
    if not referenced:
        issues.append(_issue("warning", "Course does not reference any sourceIds."))
    if _source_record_count(course) == 0 and referenced:
        issues.append(_issue("warning", "Course references sourceIds but does not include course-level sourceRecords."))
    integrity = assess_course_source_integrity(course)
    for integrity_issue in integrity["issues"]:
        issues.append(
            _issue(
                "error" if integrity_issue["severity"] == "error" else "warning",
                integrity_issue["message"],
                integrity_issue.get("location"),
            )
        )
    if has_unverified_submitted_source_coverage(course, integrity["metrics"]):
        issues.append(_issue("error", "Submitted sources exist, but Lycium could not verify concept-level or section-level source coverage.", "metadata.sourceCoverageTrace"))
    return _gate(
        "source_analysis",
        "Source references, concept coverage, and section citation integrity were inspected.",
        issues,
        {
            "referencedSourceIdCount": len(referenced),
            "sourceRecordCount": _source_record_count(course), "conceptCoverage": integrity.get("conceptCoverage", []), "blockCoverage": integrity.get("blockCoverage", []),
            **integrity["metrics"],
        },
    )


def _gate_source_enrichment(course: dict[str, Any]) -> GateResult:
    source_record_count = _source_record_count(course)
    issues: list[GateIssue] = []
    if source_record_count < 2:
        issues.append(_issue("warning", "Course has fewer than two course-level source records; supplemental source coverage may be weak."))
    return _gate("source_enrichment", "Supplemental source coverage was checked for diversity.", issues, {"sourceRecordCount": source_record_count})


def _gate_classification(course: dict[str, Any]) -> GateResult:
    issues: list[GateIssue] = []
    for error in validate_course_taxonomy(course):
        location = "department" if "department" in error else "category"
        issues.append(_issue("error", error, location))
    tags = course.get("tags")
    if not isinstance(tags, list) or not any(isinstance(tag, str) and tag.strip() for tag in tags):
        issues.append(_issue("warning", "Course should include searchable tags.", "tags"))
    return _gate("classification", "College/school category, department, and searchable tags were checked.", issues)


def _gate_scope(course: dict[str, Any]) -> GateResult:
    metadata = course.get("metadata") if isinstance(course.get("metadata"), dict) else {}
    scope = metadata.get("scope") if isinstance(metadata.get("scope"), dict) else {}
    issues: list[GateIssue] = []
    if metadata.get("pacingLabel") not in {"Module", "Week"}:
        issues.append(_issue("warning", "metadata.pacingLabel should be exactly Module or Week.", "metadata.pacingLabel"))
    for key in ("audience", "level", "duration", "outcome"):
        if not str(scope.get(key) or "").strip():
            issues.append(_issue("warning", f"metadata.scope.{key} should be recorded.", f"metadata.scope.{key}"))
    return _gate("scope", "Course scope metadata was checked.", issues)


def _gate_module_structure(course: dict[str, Any]) -> GateResult:
    modules = _modules(course)
    issues: list[GateIssue] = []
    if not modules:
        issues.append(_issue("error", "Course must include at least one module.", "modules"))
    if len(modules) == 1:
        issues.append(_issue("warning", "Course has one module; confirm that the scope is intentionally compact.", "modules"))
    for index, module in enumerate(modules, start=1):
        sections = _sections(module)
        location = f"modules[{index}]"
        if not sections:
            issues.append(_issue("error", "Module must include sections.", location))
        artifact_only = (course.get("metadata") or {}).get("contentComposition") == ARTIFACT_ONLY_COMPOSITION
        if sections and not artifact_only and not _is_summary_section(sections[-1]):
            issues.append(_issue("error", "Module must end with a summary/concept review section.", location))
    return _gate("module_structure", "Module count, sections, and terminal summaries were checked.", issues, {"moduleCount": len(modules)})
