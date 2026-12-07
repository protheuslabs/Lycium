from __future__ import annotations

import re
from typing import Any, Literal
from app.course_generation_scenario_specs import COURSE_SCENARIOS, PROGRAM_SCENARIOS


ScenarioStatus = Literal["passed", "needs_review", "failed"]


FindingSeverity = Literal["warning", "error"]


SCENARIO_EVAL_VERSION = "course-generation-scenarios-v1"


SCENARIO_PROMPT_FILLER_PATTERNS = [
    re.compile(pattern, re.IGNORECASE)
    for pattern in [
        r"\bthe model should\b",
        r"\bthe agent should\b",
        r"\bwrite (?:a|the) lesson\b",
        r"\bgenerate (?:instructional )?content\b",
        r"\bcontent goes here\b",
        r"\btodo\b",
        r"\bthis lesson supports the module objective\b",
        r"\bworking model studies\b",
    ]
]


def list_generation_eval_scenarios() -> dict[str, list[dict[str, str]]]:
    return {
        "courses": [{"id": scenario_id, "label": spec["label"]} for scenario_id, spec in COURSE_SCENARIOS.items()],
        "programs": [{"id": scenario_id, "label": spec["label"]} for scenario_id, spec in PROGRAM_SCENARIOS.items()],
    }


def _items(value: Any) -> list[dict[str, Any]]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _has_items(value: Any) -> bool:
    return isinstance(value, list) and bool(value)


def _text(value: Any) -> str:
    return value if isinstance(value, str) else ""


def _strings(value: Any) -> list[str]:
    return [str(item).strip() for item in value if str(item).strip()] if isinstance(value, list) else []


def _normalize(value: str) -> str:
    return re.sub(r"[^a-z0-9+#/]+", " ", value.lower()).strip()


def _keyword_present(blob: str, keyword: str) -> bool:
    normalized_blob = f" {_normalize(blob)} "
    normalized_keyword = _normalize(keyword)
    if f" {normalized_keyword} " in normalized_blob:
        return True
    tokens = [token for token in normalized_keyword.split() if len(token) > 2]
    return bool(tokens) and all(f" {token} " in normalized_blob for token in tokens)


def _finding(severity: FindingSeverity, message: str, location: str | None = None) -> dict[str, str]:
    payload = {"severity": severity, "message": message}
    if location:
        payload["location"] = location
    return payload


def _check(
    *,
    key: str,
    label: str,
    score: float,
    findings: list[dict[str, str]],
    metrics: dict[str, Any],
) -> dict[str, Any]:
    clipped = round(max(0.0, min(1.0, score)), 2)
    if any(finding["severity"] == "error" for finding in findings) or clipped < 0.55:
        status: ScenarioStatus = "failed"
    elif findings or clipped < 0.85:
        status = "needs_review"
    else:
        status = "passed"
    return {"key": key, "label": label, "score": clipped, "status": status, "findings": findings, "metrics": metrics}


def evaluate_program_generation_scenario(program_payload: dict[str, Any], scenario_id: str) -> dict[str, Any]:
    from app.program_generation_scenarios import evaluate_program_generation_scenario as _evaluate_program_generation_scenario

    return _evaluate_program_generation_scenario(program_payload, scenario_id)


def _scenario_report(*, scenario_id: str, label: str, kind: str, checks: list[dict[str, Any]]) -> dict[str, Any]:
    score = round(sum(float(check["score"]) for check in checks) / max(1, len(checks)), 2)
    failed_count = sum(1 for check in checks if check["status"] == "failed")
    needs_review_count = sum(1 for check in checks if check["status"] == "needs_review")
    status: ScenarioStatus = "failed" if failed_count else "needs_review" if needs_review_count or score < 0.9 else "passed"
    return {
        "evalVersion": SCENARIO_EVAL_VERSION,
        "scenarioId": scenario_id,
        "scenarioLabel": label,
        "kind": kind,
        "status": status,
        "score": score,
        "checks": checks,
        "recommendations": [
            f"{check['label']}: {finding['message']}"
            for check in checks
            for finding in check["findings"]
        ][:12],
        "metrics": {
            "checkCount": len(checks),
            "failedCheckCount": failed_count,
            "needsReviewCheckCount": needs_review_count,
        },
    }
