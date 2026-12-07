from __future__ import annotations
import threading
from datetime import UTC, datetime
from typing import Any
import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session
from app import db
from app.coverage import recompute_coverage
from app.course_agent_harness import CourseAgentError, generate_course_with_agent_staged
from app.course_generation_job_helpers import source_gap_job_result
from app.course_generation_readiness import should_wait_for_supplied_sources
from app.course_generation_status import course_generation_workflow_status
from app.course_source_gaps import create_needs_sources_course_snapshot
from app.generation import generate_course_direct
from app.ingestion import ingest_source
from app.local_store import mark_agent_model_error, require_verified_active_agent_profile, save_course_snapshot
from app.models import CourseSnapshot, Job, Source
from app.source_index import persist_source_corpus_run


GENERATION_JOB_LOG_LIMIT = 5
MODEL_BLOCKING_PROVIDER_STATUS_CODES = {402, 404}
_AGENT_COURSE_GENERATION_QUEUE_LOCK = threading.Lock()


def enqueue_job(session: Session, *, job_type: str, payload: dict[str, Any]) -> Job:
    job = Job(job_type=job_type, payload=payload, status="pending", result={})
    session.add(job)
    session.flush()
    return job


def list_jobs(session: Session, *, status: str | None = None, limit: int = 100) -> list[Job]:
    stmt = select(Job).order_by(Job.created_at.desc()).limit(limit)
    if status:
        stmt = stmt.where(Job.status == status)
    return list(session.scalars(stmt))


def _run_ingest_source(session: Session, payload: dict[str, Any]) -> dict[str, Any]:
    required = payload.get("url")
    if not required:
        raise ValueError("ingest_source job requires payload.url")
    result = ingest_source(
        session,
        url=payload["url"],
        source_type=payload.get("source_type", "web"),
        license=payload.get("license", "unknown"),
        is_free=bool(payload.get("is_free", True)),
        author=payload.get("author"),
        publisher=payload.get("publisher"),
        archive_requested=bool(payload.get("archive_requested", False)),
    )
    return {
        "source_id": result.source_id,
        "snapshot_id": result.snapshot_id,
        "new_snapshot": result.new_snapshot,
        "knowledge_objects_created": result.knowledge_objects_created,
        "topic": result.topic,
    }


def _run_recompute_coverage(session: Session, payload: dict[str, Any]) -> dict[str, Any]:
    topic = payload.get("topic")
    rows = recompute_coverage(session, topic=topic)
    return {"updated_topics": [row.topic for row in rows], "count": len(rows)}


def _run_generate_course(session: Session, payload: dict[str, Any]) -> dict[str, Any]:
    prompt = payload.get("prompt")
    if not prompt:
        raise ValueError("generate_course job requires payload.prompt")
    snapshot = generate_course_direct(
        session,
        prompt=prompt,
        learner_id=payload.get("learner_id"),
        level=payload.get("level"),
        language=payload.get("language", "en"),
        source_policy=payload.get("source_policy", "balanced"),
        free_only=bool(payload.get("free_only", False)),
        trust_min=float(payload.get("trust_min", 0.0)),
        desired_module_count=int(payload.get("desired_module_count", 3)),
        expected_duration_minutes=int(payload.get("expected_duration_minutes") or 180),
        source_urls=[str(url) for url in payload.get("source_urls") or []],
        source_packet_id=payload.get("source_packet_id"),
        source_packet=payload.get("source_packet") if isinstance(payload.get("source_packet"), dict) else None,
        category=payload.get("category"),
        department=payload.get("department"),
    )
    return {"course_snapshot_id": snapshot.id, "title": snapshot.title}


def _run_revalidate_source(session: Session, payload: dict[str, Any]) -> dict[str, Any]:
    source: Source | None = None
    if "source_id" in payload:
        source = session.get(Source, int(payload["source_id"]))
    elif "url" in payload:
        source = session.scalar(select(Source).where(Source.canonical_url == payload["url"]))
    if source is None:
        raise ValueError("revalidate_source job requires a valid source_id or url")

    try:
        with httpx.Client(timeout=10.0, follow_redirects=True) as client:
            response = client.head(source.canonical_url)
            if response.status_code >= 400:
                response = client.get(source.canonical_url)
        source.link_health = "healthy" if response.status_code < 400 else "broken"
        source.last_verified_at = datetime.now(UTC)
        return {"source_id": source.id, "status_code": response.status_code, "link_health": source.link_health}
    except Exception as exc:
        source.link_health = "unknown"
        source.last_verified_at = datetime.now(UTC)
        return {"source_id": source.id, "link_health": source.link_health, "error": str(exc)}


def _generation_expected_stage_count(payload: dict[str, Any]) -> int:
    desired_modules = int(payload.get("desired_module_count") or 3)
    return max(1, 1 + desired_modules * 7)


def _checkpoint_stage(trace: dict[str, Any]) -> str | None:
    stages = trace.get("stages")
    if isinstance(stages, list) and stages:
        latest = stages[-1]
        if isinstance(latest, dict):
            return str(latest.get("stage") or "")
    return None


def _checkpoint_progress(payload: dict[str, Any], trace: dict[str, Any]) -> float:
    stages = trace.get("stages")
    completed = len(stages) if isinstance(stages, list) else 0
    return min(0.95, completed / _generation_expected_stage_count(payload))


def _workflow_status_result(
    payload: dict[str, Any],
    *,
    stage: str,
    progress: float,
    trace: dict[str, Any] | None = None,
    detail: str | None = None,
) -> dict[str, Any]:
    workflow_status = course_generation_workflow_status(
        stage=stage,
        progress=progress,
        trace=trace,
        detail=detail,
    )
    result: dict[str, Any] = {
        "request": payload,
        "progress": progress,
        "current_stage": stage,
        "message": workflow_status["message"],
        "workflow_status": workflow_status,
    }
    if isinstance(trace, dict):
        result["trace"] = trace
    return result


def _update_generation_job(job_id: int, updates: dict[str, Any], *, status: str | None = None, error: str | None = None) -> None:
    with db.SessionLocal() as session:
        job = session.get(Job, job_id)
        if job is None:
            return
        result = dict(job.result or {})
        result.update(updates)
        job.result = result
        if status is not None:
            job.status = status
        if error is not None:
            job.error = error
        if status in {"completed", "failed"}:
            _trim_generation_job_logs(session)
        session.commit()


def _trim_generation_job_logs(session: Session) -> None:
    generation_jobs = list(
        session.scalars(
            select(Job)
            .where(Job.job_type == "agent_generate_course_staged")
            .order_by(Job.created_at.desc(), Job.id.desc())
        )
    )
    for old_job in generation_jobs[GENERATION_JOB_LOG_LIMIT:]:
        session.delete(old_job)


def _course_snapshot_payload(snapshot: CourseSnapshot) -> dict[str, Any]:
    return {
        "id": snapshot.id,
        "title": snapshot.title,
        "status": snapshot.status,
        "structure": snapshot.structure,
        "generation_trace": snapshot.generation_trace,
        "created_at": snapshot.created_at.isoformat(),
        "updated_at": snapshot.updated_at.isoformat(),
    }


def _persist_source_index_for_generation(session: Session, *, job_id: int, payload: dict[str, Any], trace: dict[str, Any]) -> None:
    synthesis = trace.get("source_corpus_synthesis") or trace.get("sourceCorpusSynthesis")
    if not isinstance(synthesis, dict):
        return
    persist_source_corpus_run(
        session,
        consumer="lycium",
        context_id=f"course-generation-job:{job_id}",
        prompt=str(payload.get("prompt") or ""),
        source_urls=[str(url) for url in payload.get("source_urls") or []],
        synthesis=synthesis,
    )


def _mark_model_error_from_generation_failure(
    agent_profile: dict[str, Any] | None,
    payload: dict[str, Any],
    exc: CourseAgentError,
) -> None:
    if not agent_profile:
        return
    key_id = str(agent_profile.get("id") or "").strip()
    if not key_id:
        return
    trace = exc.trace if isinstance(exc.trace, dict) else {}
    model = str(trace.get("model") or payload.get("model") or agent_profile.get("model") or "").strip()
    if not model:
        return

    statuses: set[int] = set()
    status = trace.get("provider_http_status")
    if isinstance(status, int):
        statuses.add(status)
    attempts = trace.get("provider_attempts")
    if isinstance(attempts, list):
        for attempt in attempts:
            if isinstance(attempt, dict) and isinstance(attempt.get("status_code"), int):
                statuses.add(attempt["status_code"])

    message = str(exc)
    lowered_message = message.lower()
    is_model_blocking_error = bool(statuses & MODEL_BLOCKING_PROVIDER_STATUS_CODES) or (
        bool(statuses & {400, 403})
        and any(marker in lowered_message for marker in ("model", "payment", "quota", "usage", "permission"))
    )
    if not is_model_blocking_error:
        return

    try:
        mark_agent_model_error(key_id, model, message)
    except ValueError:
        return


def _complete_known_source_gap_job(job_id: int, payload: dict[str, Any]) -> bool:
    readiness = payload.get("generation_readiness") if isinstance(payload.get("generation_readiness"), dict) else None
    if not readiness or not should_wait_for_supplied_sources(readiness, payload):
        return False

    with db.SessionLocal() as session:
        job = session.get(Job, job_id)
        if job is None:
            return True
        snapshot = create_needs_sources_course_snapshot(
            session,
            prompt=str(payload.get("prompt") or ""),
            learner_id=payload.get("learner_id"),
            level=payload.get("level"),
            language=str(payload.get("language") or "en"),
            source_policy=str(payload.get("source_policy") or "balanced"),
            desired_module_count=int(payload.get("desired_module_count") or 3),
            expected_duration_minutes=payload.get("expected_duration_minutes"),
            credits=payload.get("credits"),
            credit_system=payload.get("credit_system"),
            curriculum_context=payload.get("curriculum_context"),
            source_urls=[str(url) for url in payload.get("source_urls") or []],
            source_packet=payload.get("source_packet") if isinstance(payload.get("source_packet"), dict) else None,
            category=payload.get("category"),
            department=payload.get("department"),
            source_gate=readiness.get("sourceGate") if isinstance(readiness.get("sourceGate"), dict) else None,
            generation_readiness=readiness,
        )
        session.refresh(snapshot)
        save_course_snapshot(snapshot)
        source_gap_job_result(session, job, snapshot)
        _trim_generation_job_logs(session)
        session.commit()
    return True
