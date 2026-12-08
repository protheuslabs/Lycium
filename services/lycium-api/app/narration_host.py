"""Hosted entry point for the existing authenticated narration API.

Local administration and course-generation routes stay in app.main:app.
"""
from app.main import create_app

app = create_app()
# Reuse the existing handlers, Supabase authentication, database and quotas.
app.router.routes = [route for route in app.router.routes if getattr(route, "path", "") in {"/healthz", "/v1/authoring/narration"}]
