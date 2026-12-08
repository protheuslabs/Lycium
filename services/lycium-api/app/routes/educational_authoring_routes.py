from __future__ import annotations

from datetime import UTC, datetime, timedelta

import os

import httpx
from fastapi import FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy import delete

from app.educational_artifact_authoring import ArtifactAuthoringRequest, generate_educational_artifact
from app.local_store import require_verified_active_agent_profile
from app.course_agent_types import CourseAgentError
from app import db
from app.models import ArtifactAuthoringQuota
from app.routes.course_review_routes import _authenticated_supabase_user


_QUOTA_WINDOWS = (("user-hour", timedelta(hours=1), 3), ("user-day", timedelta(days=1), 8), ("global-day", timedelta(days=1), 30))
_NARRATION_QUOTA_WINDOWS = (("narration-hour", timedelta(hours=1), 30), ("narration-day", timedelta(days=1), 60), ("narration-global-day", timedelta(days=1), 300))
_NARRATION_VOICES = {"alloy", "ash", "ballad", "coral", "echo", "fable", "marin", "cedar", "nova", "onyx", "sage", "shimmer", "verse"}


class NarrationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=4096)
    voice: str = Field(default="marin", min_length=1, max_length=24)


def _consume_authoring_quota(user_id: str, now: datetime | None = None) -> None:
    current = now or datetime.now(UTC)
    dialect = db.engine.dialect.name
    insert = pg_insert if dialect == "postgresql" else sqlite_insert if dialect == "sqlite" else None
    if insert is None:
        raise HTTPException(status_code=503, detail="AI authoring request limits are unavailable for this database.")
    try:
        with db.engine.begin() as connection:
            connection.execute(delete(ArtifactAuthoringQuota).where(ArtifactAuthoringQuota.window_start < current - timedelta(days=2)))
            for scope, duration, limit in _QUOTA_WINDOWS:
                seconds = int(duration.total_seconds())
                bucket_epoch = int(current.timestamp()) // seconds * seconds
                bucket = datetime.fromtimestamp(bucket_epoch, UTC)
                scope_key = "global" if scope == "global-day" else f"{scope}:{user_id}"
                statement = insert(ArtifactAuthoringQuota).values(
                    scope=scope_key, window_start=bucket, request_count=1,
                ).on_conflict_do_update(
                    index_elements=["scope", "window_start"],
                    set_={"request_count": ArtifactAuthoringQuota.request_count + 1},
                    where=ArtifactAuthoringQuota.request_count < limit,
                ).returning(ArtifactAuthoringQuota.request_count)
                if connection.execute(statement).scalar_one_or_none() is None:
                    raise HTTPException(status_code=429, detail="AI authoring request limit reached. Please try again after the quota window resets.")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="AI authoring request limits could not be checked.") from exc


def _consume_narration_quota(user_id: str, now: datetime | None = None) -> None:
    current = now or datetime.now(UTC)
    dialect = db.engine.dialect.name
    insert = pg_insert if dialect == "postgresql" else sqlite_insert if dialect == "sqlite" else None
    if insert is None:
        raise HTTPException(status_code=503, detail="Narration usage limits are unavailable for this database.")
    try:
        with db.engine.begin() as connection:
            connection.execute(delete(ArtifactAuthoringQuota).where(ArtifactAuthoringQuota.window_start < current - timedelta(days=2)))
            for scope, duration, limit in _NARRATION_QUOTA_WINDOWS:
                seconds = int(duration.total_seconds())
                bucket_epoch = int(current.timestamp()) // seconds * seconds
                bucket = datetime.fromtimestamp(bucket_epoch, UTC)
                scope_key = "narration-global" if scope == "narration-global-day" else f"{scope}:{user_id}"
                statement = insert(ArtifactAuthoringQuota).values(
                    scope=scope_key, window_start=bucket, request_count=1,
                ).on_conflict_do_update(
                    index_elements=["scope", "window_start"],
                    set_={"request_count": ArtifactAuthoringQuota.request_count + 1},
                    where=ArtifactAuthoringQuota.request_count < limit,
                ).returning(ArtifactAuthoringQuota.request_count)
                if connection.execute(statement).scalar_one_or_none() is None:
                    raise HTTPException(status_code=429, detail="Narration generation limit reached. Continue with browser narration or try again after the quota resets.")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Narration usage limits could not be checked.") from exc


def _generate_narration(payload: NarrationRequest, authorization: str | None) -> Response:
    user_id = _authenticated_supabase_user(authorization)
    hosted_key = os.getenv("LYCIUM_NARRATION_OPENAI_API_KEY", "").strip()
    try:
        profile = {"provider_id": "openai", "agent_api_key": hosted_key} if hosted_key else require_verified_active_agent_profile()
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if str(profile.get("provider_id") or "openai") != "openai":
        raise HTTPException(status_code=409, detail="Cached narration currently requires an active OpenAI provider. Browser narration remains available.")
    if payload.voice not in _NARRATION_VOICES:
        raise HTTPException(status_code=422, detail="Choose a supported narration voice.")
    _consume_narration_quota(user_id)
    try:
        upstream = httpx.post(
            "https://api.openai.com/v1/audio/speech",
            headers={"Authorization": f"Bearer {profile['agent_api_key']}", "Content-Type": "application/json"},
            json={"model": "gpt-4o-mini-tts", "voice": payload.voice, "input": payload.text, "response_format": "mp3"},
            timeout=90,
        )
        upstream.raise_for_status()
    except httpx.HTTPStatusError as exc:
        status = 429 if exc.response.status_code == 429 else 502
        raise HTTPException(status_code=status, detail="The speech provider could not generate this narration.") from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="The speech provider is temporarily unavailable.") from exc
    return Response(
        content=upstream.content,
        media_type="audio/mpeg",
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )


def _generate(kind: str, payload: ArtifactAuthoringRequest, authorization: str | None) -> dict:
    try:
        user_id = _authenticated_supabase_user(authorization)
        profile = require_verified_active_agent_profile()
        _consume_authoring_quota(user_id)
        return generate_educational_artifact(
            kind=kind,  # type: ignore[arg-type]
            request=payload,
            provider_id=str(profile.get("provider_id") or "openai"),
            api_key=str(profile["agent_api_key"]),
            model=str(profile.get("model") or "") or None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except CourseAgentError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


def register(app: FastAPI) -> None:
    @app.post("/v1/authoring/presentations")
    def author_presentation(payload: ArtifactAuthoringRequest, authorization: str | None = Header(default=None, alias="Authorization")) -> dict:
        return _generate("slideshow", payload, authorization)

    @app.post("/v1/authoring/assessments")
    def author_assessment(payload: ArtifactAuthoringRequest, authorization: str | None = Header(default=None, alias="Authorization")) -> dict:
        return _generate("assessment", payload, authorization)

    @app.post("/v1/authoring/narration")
    def generate_narration(payload: NarrationRequest, authorization: str | None = Header(default=None, alias="Authorization")) -> Response:
        return _generate_narration(payload, authorization)

