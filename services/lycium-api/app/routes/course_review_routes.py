from __future__ import annotations

from fastapi import Depends, FastAPI, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.course_quality import apply_course_quality_gate, assess_course_quality
from app.db import get_session
from app.local_store import save_course_snapshot
from app.models import CourseSnapshot
from app.schemas import CoursePublishRequest, CourseQualityReportRead, CourseSectionLockRequest, CourseSnapshotRead
from copy import deepcopy
from typing import Any
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.config import SETTINGS


def _authenticated_supabase_user(authorization: str | None) -> str:
    if not SETTINGS.supabase_url or not SETTINGS.supabase_publishable_key:
        raise HTTPException(status_code=503, detail="Supabase Auth is not configured for artifact-backed course publishing.")
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Sign in to publish courses containing independent educational artifacts.")
    request = Request(
        f"{SETTINGS.supabase_url.rstrip('/')}/auth/v1/user",
        headers={"apikey": SETTINGS.supabase_publishable_key, "Authorization": f"Bearer {token.strip()}"},
    )
    try:
        with urlopen(request, timeout=8) as response:
            user = json.loads(response.read())
    except HTTPError as exc:
        if exc.code in {400, 401, 403}:
            raise HTTPException(status_code=401, detail="Your sign-in session is invalid or expired. Sign in again.") from exc
        raise HTTPException(status_code=502, detail="Could not verify the Supabase sign-in session.") from exc
    except (URLError, TimeoutError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Could not verify the Supabase sign-in session.") from exc
    user_id = user.get("id") if isinstance(user, dict) else None
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(status_code=401, detail="Supabase did not return a valid authenticated account.")
    return user_id


def _course_with_artifact_documents(structure: dict[str, Any], artifacts: dict[str, dict[str, Any]]) -> dict[str, Any]:
    evaluation = deepcopy(structure)
    for module in evaluation.get("modules", []) if isinstance(evaluation, dict) else []:
        for section in module.get("sections", []) if isinstance(module, dict) else []:
            for block in section.get("content", []) if isinstance(section, dict) else []:
                if not isinstance(block, dict):
                    continue
                for prefix, artifact_type, document_key in (
                    ("assessment", "assessment", "assessmentDocument"),
                    ("presentation", "slideshow", "presentationDocument"),
                ):
                    reference = block.get(f"{prefix}Ref")
                    artifact = artifacts.get(reference) if isinstance(reference, str) else None
                    if isinstance(artifact, dict) and artifact.get("type") == artifact_type and isinstance(artifact.get("document"), dict):
                        block[document_key] = artifact["document"]
    return evaluation


def _is_snapshot_replacement_only(current: Any, requested: Any) -> bool:
    if isinstance(current, list) and isinstance(requested, list):
        return len(current) == len(requested) and all(_is_snapshot_replacement_only(left, right) for left, right in zip(current, requested))
    if isinstance(current, dict) and isinstance(requested, dict):
        current_keys, requested_keys = set(current), set(requested)
        for kind, snapshot_key in (("slideshow", "presentationDocument"), ("assessment", "assessmentDocument")):
            reference_key = "presentationRef" if kind == "slideshow" else "assessmentRef"
            revision_key = "presentationVersion" if kind == "slideshow" else "assessmentVersion"
            if snapshot_key in current and snapshot_key not in requested:
                if reference_key not in requested or revision_key not in requested:
                    return False
                try:
                    if not str(requested[reference_key]).strip() or int(requested[revision_key]) < 1:
                        return False
                except (TypeError, ValueError):
                    return False
                current_keys.discard(snapshot_key)
                requested_keys.discard(reference_key)
                requested_keys.discard(revision_key)
                break
        if current_keys != requested_keys:
            return False
        return all(_is_snapshot_replacement_only(current[key], requested[key]) for key in current_keys)
    return current == requested


def _get_course_or_404(session: Session, course_snapshot_id: int) -> CourseSnapshot:
    row = session.get(CourseSnapshot, course_snapshot_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Course snapshot not found")
    return row


def _set_locked_section(structure: dict, section_id: str, locked: bool) -> dict:
    metadata = dict(structure.get("metadata") or {})
    review = dict(metadata.get("review") or {})
    locked_section_ids = set(review.get("lockedSectionIds") or [])
    if locked:
        locked_section_ids.add(section_id)
    else:
        locked_section_ids.discard(section_id)
    review["lockedSectionIds"] = sorted(locked_section_ids)
    metadata["review"] = review
    return {**structure, "metadata": metadata}


def register(app: FastAPI) -> None:
    @app.get("/v1/courses/{course_snapshot_id}/quality-report", response_model=CourseQualityReportRead)
    def get_course_quality_report(course_snapshot_id: int, session: Session = Depends(get_session)) -> dict:
        row = _get_course_or_404(session, course_snapshot_id)
        return assess_course_quality(row.structure, gate="publish")

    @app.post("/v1/courses/{course_snapshot_id}/submit-review", response_model=CourseSnapshotRead)
    def submit_course_for_review(course_snapshot_id: int, session: Session = Depends(get_session)) -> CourseSnapshot:
        row = _get_course_or_404(session, course_snapshot_id)
        apply_course_quality_gate(row, gate="review")
        session.commit()
        session.refresh(row)
        save_course_snapshot(row)
        return row

    @app.post("/v1/courses/{course_snapshot_id}/publish", response_model=CourseSnapshotRead)
    def publish_course(
        course_snapshot_id: int,
        payload: CoursePublishRequest | None = None,
        authorization: str | None = Header(default=None, alias="Authorization"),
        session: Session = Depends(get_session),
    ) -> CourseSnapshot:
        row = _get_course_or_404(session, course_snapshot_id)
        if payload and (payload.structure is not None or payload.artifact_documents):
            _authenticated_supabase_user(authorization)
        if payload and payload.structure is not None and not _is_snapshot_replacement_only(row.structure, payload.structure):
            raise HTTPException(status_code=422, detail="Artifact-backed publication may only replace inline presentation or assessment snapshots with versioned references.")
        if payload and payload.artifact_documents:
            for artifact_id, artifact in payload.artifact_documents.items():
                if not isinstance(artifact, dict) or artifact.get("type") not in {"assessment", "slideshow"} or not isinstance(artifact.get("document"), dict):
                    raise HTTPException(status_code=422, detail=f"Invalid published artifact payload for {artifact_id}.")
            references = set()
            for module in (payload.structure or row.structure).get("modules", []):
                for section in module.get("sections", []) if isinstance(module, dict) else []:
                    for block in section.get("content", []) if isinstance(section, dict) else []:
                        if isinstance(block, dict):
                            references.update(value for value in (block.get("assessmentRef"), block.get("presentationRef")) if isinstance(value, str))
            if set(payload.artifact_documents) - references:
                raise HTTPException(status_code=422, detail="Artifact payload contains documents that are not referenced by this course.")
        if payload and payload.structure is not None:
            row.structure = payload.structure
        evaluation_structure = _course_with_artifact_documents(row.structure, payload.artifact_documents if payload else {})
        report = apply_course_quality_gate(row, gate="publish", evaluation_structure=evaluation_structure)
        if not report["passed"] and not (payload and payload.force):
            session.rollback()
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=report)

        trace = dict(row.generation_trace or {})
        lifecycle = dict(trace.get("lifecycle") or {})
        lifecycle["reviewedBy"] = payload.reviewer_id if payload else None
        lifecycle["reviewNotes"] = payload.notes if payload else None
        lifecycle["qualityReport"] = report
        trace["lifecycle"] = lifecycle
        row.generation_trace = trace
        row.status = "published"
        session.commit()
        session.refresh(row)
        save_course_snapshot(row)
        return row

    @app.post("/v1/courses/{course_snapshot_id}/sections/lock", response_model=CourseSnapshotRead)
    def lock_course_section(
        course_snapshot_id: int,
        payload: CourseSectionLockRequest,
        session: Session = Depends(get_session),
    ) -> CourseSnapshot:
        row = _get_course_or_404(session, course_snapshot_id)
        row.structure = _set_locked_section(dict(row.structure), payload.section_id, payload.locked)
        row.version += 1
        row.status = "ready_for_review" if row.status == "published" else row.status
        apply_course_quality_gate(row, gate="review")
        session.commit()
        session.refresh(row)
        save_course_snapshot(row)
        return row
