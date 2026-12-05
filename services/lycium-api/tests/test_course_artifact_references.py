from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.routes import course_review_routes
from app.routes.course_review_routes import _course_with_artifact_documents, _is_snapshot_replacement_only


def test_course_quality_receives_artifact_documents_without_persisting_snapshots() -> None:
    structure = {"modules": [{"sections": [{"content": [
        {"type": "assessmentActivity", "assessmentRef": "assessment-1", "assessmentVersion": 3},
        {"type": "slideshow", "presentationRef": "slides-1", "presentationVersion": 2},
    ]}]}]}
    artifact_documents = {
        "assessment-1": {"type": "assessment", "document": {"id": "assessment-1", "tasks": [{"type": "quiz"}]}},
        "slides-1": {"type": "slideshow", "document": {"id": "slides-1", "slides": [{"title": "Lesson"}]}},
        "wrong-kind": {"type": "assessment", "document": {"id": "ignored"}},
    }

    evaluation = _course_with_artifact_documents(structure, artifact_documents)

    evaluated_blocks = evaluation["modules"][0]["sections"][0]["content"]
    stored_blocks = structure["modules"][0]["sections"][0]["content"]
    assert evaluated_blocks[0]["assessmentDocument"]["id"] == "assessment-1"
    assert evaluated_blocks[1]["presentationDocument"]["id"] == "slides-1"
    assert "assessmentDocument" not in stored_blocks[0]
    assert "presentationDocument" not in stored_blocks[1]


def test_course_quality_ignores_mismatched_artifact_type() -> None:
    structure = {"modules": [{"sections": [{"content": [{"type": "assessmentActivity", "assessmentRef": "x"}]}]}]}
    evaluation = _course_with_artifact_documents(structure, {"x": {"type": "slideshow", "document": {"id": "x"}}})
    assert "assessmentDocument" not in evaluation["modules"][0]["sections"][0]["content"][0]


def test_artifact_publication_structure_can_only_replace_inline_documents_with_versioned_references() -> None:
    old = {"modules": [{"sections": [{"title": "Lesson", "content": [
        {"type": "assessmentActivity", "title": "Check", "assessmentDocument": {"id": "local", "tasks": []}},
    ]}]}]}
    new = {"modules": [{"sections": [{"title": "Lesson", "content": [
        {"type": "assessmentActivity", "title": "Check", "assessmentRef": "assessment-uuid", "assessmentVersion": 1},
    ]}]}]}
    assert _is_snapshot_replacement_only(old, new)
    assert not _is_snapshot_replacement_only(old, {"modules": [{"sections": [{"title": "Renamed", "content": new["modules"][0]["sections"][0]["content"]}]}]})
    assert not _is_snapshot_replacement_only(old, {"modules": [{"sections": [{"title": "Lesson", "content": [{"type": "assessmentActivity", "assessmentRef": "x"}]}]}]})


def test_artifact_publish_requires_a_valid_supabase_access_token(monkeypatch) -> None:
    monkeypatch.setattr(course_review_routes, "SETTINGS", SimpleNamespace(
        supabase_url="https://project.supabase.co", supabase_publishable_key="publishable-key",
    ))
    class Response:
        def __enter__(self): return self
        def __exit__(self, *_args): return None
        def read(self): return b'{"id":"user-1"}'
    calls = []
    monkeypatch.setattr(course_review_routes, "urlopen", lambda request, timeout: (calls.append((request, timeout)) or Response()))
    assert course_review_routes._authenticated_supabase_user("Bearer access-token") == "user-1"
    request, timeout = calls[0]
    assert request.full_url == "https://project.supabase.co/auth/v1/user"
    assert request.get_header("Authorization") == "Bearer access-token"
    assert request.get_header("Apikey") == "publishable-key"
    assert timeout == 8
    with pytest.raises(HTTPException) as error:
        course_review_routes._authenticated_supabase_user(None)
    assert error.value.status_code == 401
