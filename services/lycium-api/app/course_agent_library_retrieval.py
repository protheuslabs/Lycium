"""Small read-only adapters for published Library evidence used during planning."""

from __future__ import annotations

from typing import Any

import httpx

from app.config import SETTINGS


def published_library_structures(*, max_characters: int = 24_000) -> dict[str, Any]:
    """Return current published editions and their complete bounded tables of contents."""
    if not SETTINGS.supabase_url or not SETTINGS.supabase_publishable_key:
        return {"status": "unavailable", "publications": [], "warning": "Hosted Library configuration is unavailable."}
    headers = {"apikey": SETTINGS.supabase_publishable_key, "Authorization": f"Bearer {SETTINGS.supabase_publishable_key}"}
    base = SETTINGS.supabase_url.rstrip("/") + "/rest/v1"
    try:
        with httpx.Client(timeout=25) as client:
            publications_response = client.get(base + "/library_publications", headers=headers, params={"status": "eq.published", "select": "id,title,subtitle,authors,editors,publisher,published_at,subjects,source_url,license", "order": "title.asc", "limit": "100"})
            publications_response.raise_for_status()
            publications = publications_response.json()
            if not isinstance(publications, list):
                raise ValueError("Library publication response was not a list.")
            output: list[dict[str, Any]] = []
            used = 0
            for publication in publications:
                if not isinstance(publication, dict):
                    continue
                edition_response = client.get(base + "/library_editions", headers=headers, params={"publication_id": f"eq.{publication.get('id')}", "status": "eq.published", "is_current": "eq.true", "select": "id,version,published_at,source_url,page_count,import_report", "order": "published_at.desc.nullslast", "limit": "1"})
                edition_response.raise_for_status()
                editions = edition_response.json()
                if not isinstance(editions, list) or not editions:
                    continue
                edition = editions[0]
                nodes_response = client.get(base + "/library_content_nodes", headers=headers, params={"edition_id": f"eq.{edition.get('id')}", "select": "id,parent_node_id,title,kind,sort_order", "order": "sort_order.asc,id.asc", "limit": "3000"})
                nodes_response.raise_for_status()
                nodes = nodes_response.json()
                if not isinstance(nodes, list):
                    nodes = []
                toc = [{key: node.get(key) for key in ("id", "parent_node_id", "title", "kind", "sort_order")} for node in nodes if isinstance(node, dict)]
                row = {"publication": publication, "edition": edition, "tableOfContents": toc}
                size = len(str(row))
                if used + size > max_characters:
                    break
                output.append(row)
                used += size
            return {"status": "available", "publications": output, "characterCount": used, "truncated": len(output) < len(publications)}
    except (httpx.HTTPError, ValueError, TypeError) as exc:
        return {"status": "error", "publications": [], "warning": f"Could not retrieve published Library structure: {type(exc).__name__}."}
