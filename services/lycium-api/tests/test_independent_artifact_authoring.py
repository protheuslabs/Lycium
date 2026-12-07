from __future__ import annotations

import json
import re
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.educational_artifact_authoring import (
    ArtifactAuthoringRequest,
    _assessment_validation,
    _messages,
    _materialize_lecture_sentences,
    _presentation_validation,
    generate_educational_artifact,
)


def test_library_retrieval_preserves_publication_edition_page_and_license(monkeypatch: pytest.MonkeyPatch) -> None:
    from app import educational_artifact_authoring as authoring

    class FakeResponse:
        def raise_for_status(self) -> None: pass
        def json(self) -> list[dict]:
            return [{
                "publication": {"id": "open-chem", "title": "Open Chemistry", "license": {"spdx": "CC-BY-4.0"}},
                "edition": {"id": "edition-2026", "source_url": "https://example.edu/book"},
                "node": {"id": "section-7", "title": "Chemical quantities"},
                "passage": {"id": "passage-12", "passage_text": "A mole contains Avogadro's number of entities.", "source_page": 112, "attribution": "Open Chemistry", "license": {"spdx": "CC-BY-4.0"}},
                "score": 0.94,
            }]

    class FakeClient:
        def __init__(self, **_kwargs): pass
        def __enter__(self): return self
        def __exit__(self, *_args): return False
        def post(self, _url: str, **_kwargs) -> FakeResponse: return FakeResponse()

    monkeypatch.setattr(authoring, "SETTINGS", SimpleNamespace(supabase_url="https://database.example", supabase_publishable_key="public-test-key", agent_model="test-model"))
    monkeypatch.setattr(authoring.httpx, "Client", FakeClient)
    evidence = authoring._library_evidence(ArtifactAuthoringRequest(request="Explain the mole concept.", objectives=["Convert between amount and entities."]))
    assert evidence[0]["text"].startswith("A mole contains")
    assert evidence[0]["citation"] == {
        "publicationId": "open-chem", "publicationTitle": "Open Chemistry", "editionId": "edition-2026",
        "contentNodeId": "section-7", "sectionTitle": "Chemical quantities", "passageId": "passage-12",
        "sourcePage": 112, "sourceUrl": "https://example.edu/book", "attribution": "Open Chemistry",
        "license": {"spdx": "CC-BY-4.0"},
    }


def test_explicit_library_section_retrieval_walks_descendants_and_keeps_precise_passage_refs(monkeypatch: pytest.MonkeyPatch) -> None:
    from app import educational_artifact_authoring as authoring

    class FakeResponse:
        def __init__(self, rows): self.rows = rows
        def raise_for_status(self): pass
        def json(self): return self.rows

    class FakeClient:
        def __init__(self, **_kwargs): pass
        def __enter__(self): return self
        def __exit__(self, *_args): return False
        def get(self, url, **_kwargs):
            if url.endswith("/library_content_nodes"):
                return FakeResponse([
                    {"id": "chapter-6", "parent_node_id": None, "title": "Electronic structure", "kind": "chapter", "sort_order": 1},
                    {"id": "section-6-4", "parent_node_id": "chapter-6", "title": "Electron configurations", "kind": "section", "sort_order": 2},
                ])
            return FakeResponse([{"id": "passage-323", "content_node_id": "section-6-4", "passage_text": "Configurations describe electron distribution.", "source_page": 323, "source_url": "https://book.example/page/323", "attribution": "Open Textbook", "license": {"spdx": "CC-BY-4.0"}}])

    monkeypatch.setattr(authoring, "SETTINGS", SimpleNamespace(supabase_url="https://database.example", supabase_publishable_key="public-test-key"))
    monkeypatch.setattr(authoring.httpx, "Client", FakeClient)
    req = ArtifactAuthoringRequest(request="Teach electron configurations", source_context={"librarySections": [{"publicationId": "chem", "publicationTitle": "Chemistry", "editionId": "edition-1", "contentNodeId": "chapter-6"}]})
    rows = authoring._library_section_evidence(req)
    assert len(rows) == 1
    assert rows[0]["text"].startswith("Configurations describe")
    assert rows[0]["citation"]["sourcePage"] == 323
    assert rows[0]["citation"]["contentNodeId"] == "section-6-4"
    assert rows[0]["citation"]["editionId"] == "edition-1"


def test_standalone_authoring_request_does_not_require_course_or_artifact_ids() -> None:
    request = ArtifactAuthoringRequest(request="Review limiting reactants for an exam.", objectives=["Identify the limiting reactant"])
    assert request.course_context is None
    assert request.objectives == ["Identify the limiting reactant"]


def test_instructional_script_budget_is_derived_from_duration_and_reported_without_becoming_a_quota() -> None:
    request = ArtifactAuthoringRequest(request="Teach this topic", instructional_duration_minutes=50)
    serialized = "\n".join(message["content"] for message in _messages("slideshow", request, []))
    assert '"targetScriptWordRange"' in serialized and "3850" in serialized and "5250" in serialized
    assert "Planning signal, not a quota" in serialized


def test_authoring_uses_the_canonical_verified_demonstration_capability_registry() -> None:
    request = ArtifactAuthoringRequest(request="Create a chemistry demonstration deck.")
    context = json.loads(_messages("slideshow", request, [])[1]["content"])
    applications = context["available_educational_applications"]
    assert {item["id"] for item in applications} == {"atom-studio", "molecule-studio", "reaction-studio", "periodic-table", "blackboard", "slideshow", "orvane", "particle-studio"}
    assert {item["id"] for item in applications if item["use_in_slides"]} == {"atom-studio", "molecule-studio", "reaction-studio", "periodic-table", "blackboard", "particle-studio"}
    reaction = next(item for item in applications if item["id"] == "reaction-studio")
    assert reaction["use_in_slides"] is True
    assert reaction["accepted_document"] == {"key": "reactionDocument", "validator": "parseReactionDocument"}
    assert any("bounded schematic playback" in operation for operation in reaction["verified_operations"])
    particle = next(item for item in applications if item["id"] == "particle-studio")
    assert particle["accepted_document"] == {"key": "particleDocument", "validator": "parseParticleDocument"}
    assert any("fixed steps" in operation for operation in particle["verified_operations"])
    assert "application_registry_rule" in context and "renderer and artifact validators" in context["application_registry_rule"]


def test_authoring_request_bounds_combined_context_payload() -> None:
    with pytest.raises(ValueError, match="120 KB"):
        ArtifactAuthoringRequest(request="Create a science lesson", instructional_artifacts=[{"content": "x" * 125_000}])


def test_presentation_contract_accepts_independent_slideshow_document() -> None:
    document = {
        "version": 1,
        "id": "limiting-reactants-review",
        "title": "Limiting Reactants",
        "theme": "scientific-blue",
        "slides": [{"id": "intro", "title": "Start", "layout": "title", "background": "#ffffff", "notes": "Explain the goal.", "learningObjectives": [], "objects": []}],
        "assets": [],
    }
    assert _presentation_validation(document) == {"valid": True, "errors": []}


def test_new_lecture_sentences_preserve_notes_and_scientific_notation() -> None:
    document = {"slides": [{"id": "s1", "notes": "A mole contains 6.02 × 10^23 entities. That number links particles to amount."}]}
    _materialize_lecture_sentences(document)
    slide = document["slides"][0]
    assert slide["lecture"]["cues"] == []
    assert len(slide["lecture"]["sentences"]) == 2
    assert "6.02 × 10^23" in slide["lecture"]["sentences"][0]["text"]
    assert "".join(item["text"] for item in slide["lecture"]["sentences"]) == slide["notes"]


def test_authored_sentence_list_is_canonical_for_legacy_notes_projection() -> None:
    document = {"slides": [{"notes": "old", "lecture": {"sentences": [{"id": "s1", "text": "First. "}, {"id": "s2", "text": "Second."}]}}]}
    _materialize_lecture_sentences(document)
    slide = document["slides"][0]
    assert slide["notes"] == "First. Second."
    assert slide["lecture"]["cues"] == []


def test_presentation_contract_reports_exact_missing_style_fields() -> None:
    document = {
        "version": 1, "id": "review", "title": "Review", "theme": "scientific-blue", "assets": [],
        "slides": [{"id": "s1", "title": "Review", "layout": "title", "background": "#fff", "notes": "Explain.", "learningObjectives": [], "objects": [{
            "id": "o1", "instanceId": "i1", "lineageId": "l1", "type": "text", "x": 0, "y": 0, "width": 200, "height": 60, "rotation": 0, "layer": 0,
            "style": {"stroke": "#18345a", "fill": "transparent", "strokeWidth": 0, "opacity": 1, "dash": "solid", "fontSize": 30, "fontWeight": 600, "textAlign": "left"}, "text": "Heading",
        }]}],
    }
    result = _presentation_validation(document)
    assert not result["valid"]
    assert "fontFamily must be sans-serif or serif" in result["errors"][0]


def test_assessment_contract_uses_canonical_schema_and_rejects_broken_answer_key() -> None:
    document = {
        "format": "lycium-assessment", "version": 1, "id": "practice", "revision": 0,
        "title": "Practice", "description": "", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks", "tasks": [{
            "id": "q1", "type": "quiz", "title": "Check", "instructions": "Choose.",
            "data": {"questions": [{"question": "Which?", "options": ["A", "B"], "answers": [3]}]},
        }],
    }
    assert not _assessment_validation(document)["valid"]
    document["tasks"][0]["data"]["questions"][0]["answers"] = [0]
    assert _assessment_validation(document)["valid"]
    document["tasks"][0]["data"]["questions"][0]["answers"] = [0, 0]
    assert not _assessment_validation(document)["valid"]
    document["tasks"][0]["data"]["questions"][0]["answers"] = [True]
    assert not _assessment_validation(document)["valid"]
    document["tasks"][0]["type"] = "unsupported"
    assert not _assessment_validation(document)["valid"]


def test_standalone_prompts_include_instructional_artifacts_and_library_provenance() -> None:
    request = ArtifactAuthoringRequest(
        request="Assess limiting reactants and theoretical yield.",
        objectives=["Calculate theoretical yield"],
        instructional_artifacts=[{"title": "Yield", "script": "Use the limiting reagent to determine product."}],
    )
    messages = _messages("assessment", request, [{"text": "The limiting reagent is consumed first.", "citation": {"editionId": "edition-1", "sourcePage": 122}}])
    serialized = "\n".join(item["content"] for item in messages)
    assert "Calculate theoretical yield" in serialized
    assert "consumed first" in serialized
    assert "edition-1" in serialized
    assert "No course identifier or association is required" in serialized


def test_assessment_prompt_uses_the_exact_renderer_backed_quiz_task_shape() -> None:
    request = ArtifactAuthoringRequest(request="Assess the supplied lesson.", grading="graded", passing_score=75)
    serialized = "\n".join(item["content"] for item in _messages("assessment", request, []))
    assert '"passingScore": 75' in serialized
    assert '"type": "quiz"' in serialized
    assert '"data": {' in serialized and '"questions": [' in serialized
    assert re.search(r'"answers":\s*\[\s*0\s*\]', serialized)
    assert '"correctAnswerIndex"' not in serialized
    assert "do not use `prompt`, `document`, `required`, or `correctAnswerIndex` on quiz tasks" in serialized


def test_assessment_schema_rejects_other_quiz_formats_instead_of_silently_adapting() -> None:
    document = {
        "format": "lycium-assessment", "version": 1, "id": "wrong-shape", "revision": 0,
        "title": "Wrong shape", "description": "", "grading": "graded", "passingScore": 70,
        "completionPolicy": "all_tasks", "tasks": [{
            "id": "q1", "type": "quiz", "title": "Question", "instructions": "Choose.",
            "prompt": "This belongs to an unsupported quiz contract.", "required": True,
            "document": {"type": "multiple-choice", "options": ["A", "B"], "correctAnswerIndex": 0},
        }],
    }
    assert not _assessment_validation(document)["valid"]


def test_authoring_repairs_one_invalid_document_using_deterministic_validation(monkeypatch: pytest.MonkeyPatch) -> None:
    from app import educational_artifact_authoring as authoring

    request = ArtifactAuthoringRequest(request="Make a short review deck.")
    valid = {
        "version": 1, "id": "review", "title": "Review", "theme": "scientific-blue", "assets": [],
        "slides": [{"id": "slide-1", "title": "Review", "layout": "title", "background": "#ffffff", "notes": "Explain the concept.", "learningObjectives": [], "objects": []}],
    }
    responses = iter([
        {"choices": [{"message": {"content": json.dumps({**valid, "slides": [{**valid["slides"][0], "layout": "unsupported"}]})}}], "usage": {"total_tokens": 12}},
        {"choices": [{"message": {"content": json.dumps(valid)}}], "usage": {"total_tokens": 9}},
    ])
    calls: list[dict] = []
    monkeypatch.setattr(authoring, "_library_evidence", lambda _request: [])
    monkeypatch.setattr(authoring, "get_agent_provider", lambda _provider: {"defaultModel": "test", "generationAdapter": "openai-chat-completions"})
    monkeypatch.setattr(authoring, "call_agent_model", lambda *_args, **kwargs: (calls.append(kwargs), next(responses))[1])
    result = generate_educational_artifact(kind="slideshow", request=request, provider_id="test", api_key="safe", model=None)
    assert len(calls) == 2
    assert all(call == {"max_output_tokens": 12000} for call in calls)
    assert result["document"]["id"] == "review"
    assert result["usage"]["total_tokens"] == 21


def test_independent_authoring_routes_use_shared_provider_and_return_reviewable_documents(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from app import educational_artifact_authoring
    from app.routes import educational_authoring_routes

    monkeypatch.setattr(educational_authoring_routes, "_authenticated_supabase_user", lambda _authorization: "authenticated-user")
    monkeypatch.setattr(educational_authoring_routes, "_consume_authoring_quota", lambda _user_id: None)
    monkeypatch.setattr(educational_authoring_routes, "require_verified_active_agent_profile", lambda: {"provider_id": "fake", "agent_api_key": "test-secret", "model": "test-model"})
    monkeypatch.setattr(educational_artifact_authoring, "get_agent_provider", lambda _provider: {"id": "fake", "defaultModel": "test-model", "generationAdapter": "openai-chat-completions"})
    monkeypatch.setattr(educational_artifact_authoring, "_library_evidence", lambda _request: [{"citation": {"publicationId": "book-1"}, "text": "Evidence"}])
    slideshow = {"version": 1, "id": "independent-slides", "title": "Review", "theme": "scientific-blue", "slides": [{"id": "s1", "title": "Review", "layout": "title", "background": "#ffffff", "notes": "Explain.", "learningObjectives": [], "objects": []}], "assets": []}
    assessment = {"format": "lycium-assessment", "version": 1, "id": "independent-assessment", "revision": 0, "title": "Check", "description": "", "grading": "graded", "passingScore": 70, "completionPolicy": "all_tasks", "tasks": [{"id": "q1", "type": "quiz", "title": "Check", "instructions": "Choose.", "data": {"questions": [{"question": "Which?", "options": ["A", "B"], "answers": [0]}]}}]}
    pending = iter([slideshow, assessment])
    monkeypatch.setattr(educational_artifact_authoring, "call_agent_model", lambda *_args, **_kwargs: {"choices": [{"message": {"content": json.dumps(next(pending))}}]})

    headers = {"Authorization": "Bearer user-session"}
    slide_response = client.post("/v1/authoring/presentations", headers=headers, json={"request": "Create a short limiting-reactants review."})
    assessment_response = client.post("/v1/authoring/assessments", headers=headers, json={"request": "Assess limiting reactants.", "grading": "graded"})
    assert slide_response.status_code == 200
    assert assessment_response.status_code == 200
    assert slide_response.json()["document"]["id"] == "independent-slides"
    assert assessment_response.json()["document"]["id"] == "independent-assessment"
    assert slide_response.json()["sourceReferences"][0]["publicationId"] == "book-1"


def test_independent_authoring_rejects_anonymous_callers_before_reading_provider_credentials(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.routes import educational_authoring_routes

    monkeypatch.setattr(educational_authoring_routes, "_authenticated_supabase_user", lambda _authorization: (_ for _ in ()).throw(__import__("fastapi").HTTPException(status_code=401)))
    monkeypatch.setattr(educational_authoring_routes, "require_verified_active_agent_profile", lambda: pytest.fail("provider profile must not be read for anonymous requests"))
    response = client.post("/v1/authoring/presentations", json={"request": "Create a concise review presentation."})
    assert response.status_code == 401


def test_narration_uses_only_server_side_openai_credentials_and_returns_audio(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    import httpx
    from app.routes import educational_authoring_routes as routes

    monkeypatch.setattr(routes, "_authenticated_supabase_user", lambda authorization: "authenticated-user" if authorization == "Bearer session" else None)
    monkeypatch.setattr(routes, "require_verified_active_agent_profile", lambda: {"provider_id": "openai", "agent_api_key": "server-only-secret"})
    monkeypatch.setattr(routes, "_consume_narration_quota", lambda _user_id: None)
    requests: list[dict] = []

    def fake_post(url, *, headers, json, timeout):
        requests.append({"url": url, "headers": headers, "json": json, "timeout": timeout})
        return httpx.Response(200, content=b"mp3-bytes", headers={"content-type": "audio/mpeg"}, request=httpx.Request("POST", url))

    monkeypatch.setattr(routes.httpx, "post", fake_post)
    response = client.post("/v1/authoring/narration", headers={"Authorization": "Bearer session"}, json={"text": "Explain the filling order."})
    assert response.status_code == 200
    assert response.content == b"mp3-bytes"
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.headers["cache-control"] == "private, no-store"
    assert requests[0]["url"] == "https://api.openai.com/v1/audio/speech"
    assert requests[0]["headers"]["Authorization"] == "Bearer server-only-secret"
    assert requests[0]["json"] == {"model": "gpt-4o-mini-tts", "voice": "marin", "input": "Explain the filling order.", "response_format": "mp3"}


def test_narration_rejects_anonymous_callers_before_reading_provider_credentials(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi import HTTPException
    from app.routes import educational_authoring_routes as routes

    monkeypatch.setattr(routes, "_authenticated_supabase_user", lambda _authorization: (_ for _ in ()).throw(HTTPException(status_code=401)))
    monkeypatch.setattr(routes, "require_verified_active_agent_profile", lambda: pytest.fail("provider profile must not be read for anonymous requests"))
    response = client.post("/v1/authoring/narration", json={"text": "A public slide script."})
    assert response.status_code == 401


def test_narration_rejects_unsupported_provider_and_oversized_scripts(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.routes import educational_authoring_routes as routes

    monkeypatch.setattr(routes, "_authenticated_supabase_user", lambda _authorization: "authenticated-user")
    monkeypatch.setattr(routes, "require_verified_active_agent_profile", lambda: {"provider_id": "openrouter", "agent_api_key": "secret"})
    unsupported = client.post("/v1/authoring/narration", headers={"Authorization": "Bearer session"}, json={"text": "A short script."})
    assert unsupported.status_code == 409
    oversized = client.post("/v1/authoring/narration", headers={"Authorization": "Bearer session"}, json={"text": "x" * 4097})
    assert oversized.status_code == 422


def test_independent_authoring_quota_is_shared_across_calls_and_scopes(monkeypatch: pytest.MonkeyPatch) -> None:
    from datetime import UTC, datetime
    from fastapi import HTTPException
    from app.routes import educational_authoring_routes as routes

    now = datetime(2026, 12, 5, 12, tzinfo=UTC)
    for _ in range(3):
        routes._consume_authoring_quota("quota-user", now)
    with pytest.raises(HTTPException) as error:
        routes._consume_authoring_quota("quota-user", now)
    assert error.value.status_code == 429
    # The rejected fourth request is rolled back from every quota scope.
    with pytest.raises(HTTPException):
        routes._consume_authoring_quota("quota-user", now)

    for index in range(27):
        routes._consume_authoring_quota(f"other-user-{index}", now)
    with pytest.raises(HTTPException) as global_error:
        routes._consume_authoring_quota("global-overflow-user", now)
    assert global_error.value.status_code == 429
