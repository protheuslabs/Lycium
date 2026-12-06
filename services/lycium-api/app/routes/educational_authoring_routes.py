from __future__ import annotations

from fastapi import FastAPI, HTTPException

from app.educational_artifact_authoring import ArtifactAuthoringRequest, generate_educational_artifact
from app.local_store import require_verified_active_agent_profile
from app.course_agent_types import CourseAgentError


def _generate(kind: str, payload: ArtifactAuthoringRequest) -> dict:
    try:
        profile = require_verified_active_agent_profile()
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
    def author_presentation(payload: ArtifactAuthoringRequest) -> dict:
        return _generate("slideshow", payload)

    @app.post("/v1/authoring/assessments")
    def author_assessment(payload: ArtifactAuthoringRequest) -> dict:
        return _generate("assessment", payload)

