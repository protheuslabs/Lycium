from fastapi.testclient import TestClient
import httpx
from app.narration_host import app
from app.routes import educational_authoring_routes as routes


def test_host_exposes_narration_and_health_without_local_administration(monkeypatch):
    from dataclasses import replace
    from app.routes import course_review_routes
    monkeypatch.setattr(course_review_routes, "SETTINGS", replace(course_review_routes.SETTINGS, supabase_url="https://auth.example", supabase_publishable_key="public-test-key"))
    assert {route.path for route in app.routes} == {"/healthz", "/v1/authoring/narration"}
    with TestClient(app) as client:
        assert client.get("/healthz").json() == {"status": "ok"}
        assert client.get("/v1/local/settings").status_code == 404
        assert client.post("/v1/authoring/narration", json={"text": "Hello"}).status_code == 401


def test_hosted_narration_uses_server_secret_after_authentication(monkeypatch):
    monkeypatch.setenv("LYCIUM_NARRATION_OPENAI_API_KEY", "test-server-key")
    monkeypatch.setattr(routes, "_authenticated_supabase_user", lambda _token: "test-user")
    monkeypatch.setattr(routes, "require_verified_active_agent_profile", lambda: (_ for _ in ()).throw(AssertionError("No local profile needed")))
    requests = []
    def fake_post(url, **kwargs):
        requests.append(kwargs)
        return httpx.Response(200, content=b"audio", request=httpx.Request("POST", url))
    monkeypatch.setattr(routes.httpx, "post", fake_post)
    with TestClient(app) as client:
        response = client.post("/v1/authoring/narration", headers={"Authorization": "Bearer test-session"}, json={"text": "Hello", "voice": "marin"})
    assert response.status_code == 200
    assert requests[0]["headers"]["Authorization"] == "Bearer test-server-key"
    assert requests[0]["json"]["voice"] == "marin"
