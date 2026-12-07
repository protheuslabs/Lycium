from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Any, Literal
from app.course_generation_stage_registry import APPLY_NESTED_REPORT_ARTIFACT_KEYS, STAGE_WORKFLOW_VERSION
from app.course_generation_stage_workflow_types import StageStatus


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _strings(value: Any) -> list[str]:
    return [str(item).strip() for item in value if str(item).strip()] if isinstance(value, list) else []


def _unique_strings(values: list[str], *, limit: int | None = None) -> list[str]:
    rows: list[str] = []
    seen: set[str] = set()
    for value in values:
        clean = str(value or "").strip()
        key = clean.lower()
        if not clean or key in seen:
            continue
        rows.append(clean)
        seen.add(key)
        if limit is not None and len(rows) >= limit:
            break
    return rows


def _workflow_result(
    *,
    stage: str,
    contract_version: str,
    status: StageStatus,
    artifacts: dict[str, Any],
    metrics: dict[str, Any] | None = None,
    issues: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    return {
        "workflowVersion": STAGE_WORKFLOW_VERSION,
        "contractVersion": contract_version,
        "stage": stage,
        "status": status,
        "checkedAt": _now(),
        "metrics": metrics or {},
        "issues": issues or [],
        "artifacts": artifacts,
    }


def compact_stage_workflow_report(report: dict[str, Any]) -> dict[str, Any]:
    artifacts = report.get("artifacts") if isinstance(report.get("artifacts"), dict) else {}
    return {
        "workflowVersion": report.get("workflowVersion"),
        "contractVersion": report.get("contractVersion"),
        "stage": report.get("stage"),
        "status": report.get("status"),
        "metrics": report.get("metrics") if isinstance(report.get("metrics"), dict) else {},
        "issues": report.get("issues") if isinstance(report.get("issues"), list) else [],
        "artifactKeys": sorted(str(key) for key in artifacts),
    }


def compact_module_apply_workflow_reports(apply_report: dict[str, Any]) -> list[dict[str, Any]]:
    artifacts = apply_report.get("artifacts") if isinstance(apply_report.get("artifacts"), dict) else {}
    reports: list[dict[str, Any]] = []
    for report_key in APPLY_NESTED_REPORT_ARTIFACT_KEYS:
        nested_report = artifacts.get(report_key)
        if isinstance(nested_report, dict):
            reports.append(compact_stage_workflow_report(nested_report))
    reports.append(compact_stage_workflow_report(apply_report))
    return reports


def _issue(severity: Literal["warning", "error"], message: str, location: str | None = None) -> dict[str, Any]:
    return {"severity": severity, "message": message, "location": location}


def _status_from_issues(issues: list[dict[str, Any]]) -> StageStatus:
    if any(issue.get("severity") == "error" for issue in issues):
        return "failed"
    return "needs_review" if issues else "passed"


def _duration_label(minutes: int | None) -> str:
    if not minutes:
        return "unspecified"
    hours, remainder = divmod(minutes, 60)
    if remainder:
        return f"{minutes} minutes"
    return f"{hours} hours" if hours != 1 else "1 hour"


def _packet_quality_value(source_packet: dict[str, Any] | None, key: str) -> Any:
    if not isinstance(source_packet, dict):
        return None
    quality = source_packet.get("quality") if isinstance(source_packet.get("quality"), dict) else {}
    snake_key = re.sub(r"(?<!^)([A-Z])", r"_\1", key).lower()
    return quality.get(key) or quality.get(snake_key) or source_packet.get(key) or source_packet.get(snake_key)


def _source_ids_from_packet(source_packet: dict[str, Any] | None) -> list[str]:
    if not isinstance(source_packet, dict):
        return []
    source_ids: list[str] = []
    for document in _items(source_packet.get("source_documents")):
        for value in (
            document.get("courseSourceId"),
            document.get("sourceId"),
            document.get("source_public_id"),
            document.get("sourcePublicId"),
            document.get("id"),
        ):
            clean = str(value or "").strip()
            if clean:
                source_ids.append(clean)
    for source in _items(source_packet.get("sources")):
        for value in (
            source.get("courseSourceId"),
            source.get("sourceId"),
            source.get("source_public_id"),
            source.get("sourcePublicId"),
            source.get("id"),
        ):
            clean = str(value or "").strip()
            if clean:
                source_ids.append(clean)
    return _unique_strings(source_ids, limit=20)
