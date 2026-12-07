from __future__ import annotations

import json
from pathlib import Path
import re
from typing import Any, Literal
from uuid import uuid4

import httpx
from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.config import SETTINGS
from app.course_agent_providers import call_agent_model, get_agent_provider
from app.course_agent_response import extract_message_content, json_from_model_text
from app.course_agent_types import CourseAgentError

_ROOT = Path(__file__).resolve().parents[3]
_ASSESSMENT_SCHEMA = json.loads((_ROOT / "packages/contracts/schemas/lycium-assessment-v1.schema.json").read_text())
_PRESENTATION_SKILL = _ROOT / "skills/presentation-generation/SKILL.md"
_ASSESSMENT_SKILL = _ROOT / "skills/assessment-generation/SKILL.md"
_DEMONSTRATION_CAPABILITIES = _ROOT / "docs/course-production/demonstration-capabilities.md"


def _available_educational_applications() -> list[dict[str, Any]]:
    source = _DEMONSTRATION_CAPABILITIES.read_text(encoding="utf-8")
    if len(source.encode("utf-8")) > 64_000:
        raise RuntimeError("The native tool capability index exceeds its authoring size limit.")
    match = re.search(r"<!-- LYCIUM_CAPABILITIES_BEGIN -->\s*```json\s*(.*?)\s*```\s*<!-- LYCIUM_CAPABILITIES_END -->", source, re.DOTALL)
    if not match:
        raise RuntimeError("The native tool capability index is missing its structured registry.")
    value = json.loads(match.group(1))
    expected = {"atom-studio", "molecule-studio", "reaction-studio", "periodic-table", "blackboard", "slideshow", "orvane", "particle-studio"}
    if not isinstance(value, list) or any(not isinstance(item, dict) or not isinstance(item.get("id"), str) or type(item.get("use_in_slides")) is not bool or not isinstance(item.get("verified_operations"), list) or not isinstance(item.get("accepted_config"), dict) for item in value):
        raise RuntimeError("The native tool capability registry has an invalid shape.")
    identifiers = [item["id"] for item in value]
    if len(identifiers) != len(set(identifiers)) or set(identifiers) != expected:
        raise RuntimeError("The native tool capability registry does not match its required tool set.")
    return value


class ArtifactAuthoringRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request: str = Field(min_length=8, max_length=6000)
    title: str | None = Field(default=None, max_length=180)
    audience: str = Field(default="", max_length=500)
    academic_level: str = Field(default="", max_length=120)
    purpose: str = Field(default="instruction", max_length=120)
    instructional_duration_minutes: int | None = Field(default=None, ge=1, le=120_000)
    narration_proportion: float = Field(default=0.7, ge=0.1, le=1.0)
    speaking_rate_min: int = Field(default=110, ge=60, le=240)
    speaking_rate_max: int = Field(default=150, ge=60, le=240)
    objectives: list[str] = Field(default_factory=list, max_length=40)
    prerequisites: list[str] = Field(default_factory=list, max_length=30)
    prior_assignments: list[dict[str, Any]] = Field(default_factory=list, max_length=24)
    source_queries: list[str] = Field(default_factory=list, max_length=8)
    source_context: dict[str, Any] = Field(default_factory=dict)
    instructional_artifacts: list[dict[str, Any]] = Field(default_factory=list, max_length=24)
    course_context: dict[str, Any] | None = None
    preferences: dict[str, Any] = Field(default_factory=dict)
    grading: Literal["graded", "ungraded"] = "graded"
    passing_score: int = Field(default=70, ge=0, le=100)

    @field_validator("source_context", "course_context", "preferences", mode="before")
    @classmethod
    def bounded_json(cls, value: Any) -> Any:
        if value is not None and len(json.dumps(value, ensure_ascii=False)) > 80_000:
            raise ValueError("Authoring context must be 80 KB or smaller.")
        return value

    @model_validator(mode="after")
    def bounded_total_context(self) -> "ArtifactAuthoringRequest":
        if self.speaking_rate_min > self.speaking_rate_max:
            raise ValueError("Minimum speaking rate cannot exceed maximum speaking rate.")
        if len(json.dumps(self.model_dump(), ensure_ascii=False)) > 120_000:
            raise ValueError("The complete AI authoring request must be 120 KB or smaller.")
        return self


def _library_evidence(request: ArtifactAuthoringRequest) -> list[dict[str, Any]]:
    if not SETTINGS.supabase_url or not SETTINGS.supabase_publishable_key:
        return []
    queries = list(dict.fromkeys([*request.source_queries, *request.objectives, request.request]))[:12]
    evidence: list[dict[str, Any]] = []
    seen: set[str] = set()
    char_count = 0
    url = SETTINGS.supabase_url.rstrip("/") + "/rest/v1/rpc/search_library"
    headers = {"apikey": SETTINGS.supabase_publishable_key, "Authorization": f"Bearer {SETTINGS.supabase_publishable_key}"}
    try:
        with httpx.Client(timeout=18) as client:
            for query in queries:
                query = query.strip()[:200]
                if not query:
                    continue
                response = client.post(url, headers=headers, json={
                    "p_query": query,
                    "p_publication_id": None,
                    "p_edition_id": None,
                    "p_include_historical": False,
                    "p_result_limit": 8,
                    "p_result_offset": 0,
                })
                response.raise_for_status()
                rows = response.json()
                if not isinstance(rows, list):
                    continue
                for row in rows:
                    if not isinstance(row, dict):
                        continue
                    publication = row.get("publication") if isinstance(row.get("publication"), dict) else {}
                    edition = row.get("edition") if isinstance(row.get("edition"), dict) else {}
                    node = row.get("node") if isinstance(row.get("node"), dict) else {}
                    passage = row.get("passage") if isinstance(row.get("passage"), dict) else {}
                    passage_id = str(passage.get("id") or "")
                    identity = passage_id or f"{edition.get('id')}:{node.get('id')}:{passage.get('source_page')}"
                    if identity in seen:
                        continue
                    text = str(passage.get("passage_text") or passage.get("text") or "").strip()
                    if not text:
                        continue
                    seen.add(identity)
                    license_value = passage.get("license") or node.get("license") or publication.get("license") or {}
                    row_value = {
                        "query": query,
                        "text": text[:7000],
                        "score": row.get("score"),
                        "citation": {
                            "publicationId": publication.get("id"),
                            "publicationTitle": publication.get("title"),
                            "editionId": edition.get("id"),
                            "contentNodeId": node.get("id"),
                            "sectionTitle": node.get("title"),
                            "passageId": passage_id or None,
                            "sourcePage": passage.get("source_page") or node.get("source_page"),
                            "sourceUrl": passage.get("source_url") or node.get("source_url") or edition.get("source_url"),
                            "attribution": passage.get("attribution") or node.get("attribution") or publication.get("attribution"),
                            "license": license_value,
                        },
                    }
                    if char_count + len(row_value["text"]) > 42_000:
                        return evidence
                    char_count += len(row_value["text"])
                    evidence.append(row_value)
                    if len(evidence) >= 48:
                        return evidence
    except (httpx.HTTPError, ValueError):
        # Library enrichment is best-effort; the authoring response reports that none was retrieved.
        return evidence
    return evidence


def _library_section_evidence(request: ArtifactAuthoringRequest) -> list[dict[str, Any]]:
    """Retrieve full selected Library sections and descendants when callers supply stable refs."""
    refs = request.source_context.get("librarySections", []) if isinstance(request.source_context, dict) else []
    if not isinstance(refs, list) or not refs or not SETTINGS.supabase_url or not SETTINGS.supabase_publishable_key:
        return []
    headers = {"apikey": SETTINGS.supabase_publishable_key, "Authorization": f"Bearer {SETTINGS.supabase_publishable_key}"}
    base = SETTINGS.supabase_url.rstrip("/") + "/rest/v1"
    result: list[dict[str, Any]] = []
    seen: set[str] = set()
    remaining = 42_000
    try:
        with httpx.Client(timeout=25) as client:
            for ref in refs[:12]:
                if not isinstance(ref, dict):
                    continue
                edition_id, root_id = str(ref.get("editionId") or ""), str(ref.get("contentNodeId") or ref.get("sectionId") or "")
                if not edition_id or not root_id or not all(re.fullmatch(r"[A-Za-z0-9._:-]{1,240}", value) for value in (edition_id, root_id)):
                    continue
                nodes_response = client.get(base + "/library_content_nodes", headers=headers, params={"edition_id": f"eq.{edition_id}", "select": "id,parent_node_id,title,kind,sort_order,source_url,blocks,attribution,license", "order": "sort_order.asc", "limit": "3000"})
                nodes_response.raise_for_status()
                nodes = nodes_response.json()
                if not isinstance(nodes, list):
                    continue
                children: dict[str, list[dict[str, Any]]] = {}
                by_id = {str(node.get("id")): node for node in nodes if isinstance(node, dict)}
                for node in by_id.values():
                    children.setdefault(str(node.get("parent_node_id") or ""), []).append(node)
                if root_id not in by_id:
                    continue
                pending, selected = [root_id], []
                while pending and len(selected) < 80:
                    node_id = pending.pop(0)
                    node = by_id[node_id]
                    selected.append(node)
                    pending.extend(str(child.get("id")) for child in children.get(node_id, []))
                passage_ids = [str(node["id"]) for node in selected]
                in_filter = "(" + ",".join(passage_ids) + ")"
                passage_response = client.get(base + "/library_passages", headers=headers, params={"edition_id": f"eq.{edition_id}", "content_node_id": "in." + in_filter, "select": "id,content_node_id,stable_anchor,passage_text,source_page,source_url,attribution,license", "order": "source_page.asc", "limit": "300"})
                passage_response.raise_for_status()
                passages = passage_response.json()
                by_node: dict[str, list[dict[str, Any]]] = {}
                for passage in passages if isinstance(passages, list) else []:
                    if isinstance(passage, dict):
                        by_node.setdefault(str(passage.get("content_node_id")), []).append(passage)
                for node in selected:
                    for passage in by_node.get(str(node["id"]), []):
                        passage_id = str(passage.get("id") or "")
                        text = str(passage.get("passage_text") or "").strip()
                        if not text or passage_id in seen:
                            continue
                        if remaining <= 0:
                            return result
                        seen.add(passage_id)
                        excerpt = text[:remaining]
                        remaining -= len(excerpt)
                        result.append({"query": f"full Library section {node.get('title')}", "text": excerpt, "citation": {"publicationId": ref.get("publicationId"), "publicationTitle": ref.get("publicationTitle"), "editionId": edition_id, "contentNodeId": node.get("id"), "sectionTitle": node.get("title"), "passageId": passage_id, "sourcePage": passage.get("source_page"), "sourceUrl": passage.get("source_url") or node.get("source_url"), "attribution": passage.get("attribution"), "license": passage.get("license")}})
                        if remaining <= 0:
                            return result
    except (httpx.HTTPError, ValueError):
        return result
    return result


def _presentation_validation(document: dict[str, Any]) -> dict[str, Any]:
    from app.course_generation_stage_workflows import _validate_generated_presentation

    normalized = dict(document)
    normalized.setdefault("courseAssociation", {"courseId": "", "lessonId": "", "resourceIds": []})
    error = _validate_generated_presentation(normalized)
    errors = [error] if error else []
    if error == "Generated Slideshow snapshot contains invalid object styling.":
        details: list[str] = []
        for slide_index, slide in enumerate(normalized.get("slides", []) if isinstance(normalized.get("slides"), list) else []):
            if not isinstance(slide, dict):
                continue
            for object_index, obj in enumerate(slide.get("objects", []) if isinstance(slide.get("objects"), list) else []):
                style = obj.get("style") if isinstance(obj, dict) and isinstance(obj.get("style"), dict) else {}
                for key, expected in (("stroke", "string"), ("fill", "string"), ("strokeWidth", "finite nonnegative number"), ("fontSize", "finite number from 1 to 512"), ("opacity", "finite number from 0 to 1"), ("fontFamily", "sans-serif or serif"), ("textAlign", "left, center, or right"), ("dash", "solid or dashed"), ("fontWeight", "400, 600, or 700")):
                    value = style.get(key)
                    valid = (
                        isinstance(value, str) if expected == "string" else
                        (isinstance(value, (int, float)) and not isinstance(value, bool)) if expected.startswith("finite") else
                        value in {"sans-serif", "serif"} if key == "fontFamily" else
                        value in {"left", "center", "right"} if key == "textAlign" else
                        value in {"solid", "dashed"} if key == "dash" else
                        value in {400, 600, 700}
                    )
                    if valid and isinstance(value, (int, float)) and not isinstance(value, bool):
                        valid = (value >= 0 if key == "strokeWidth" else 1 <= value <= 512 if key == "fontSize" else 0 <= value <= 1 if key == "opacity" else True)
                    if not valid:
                        details.append(f"slides[{slide_index}].objects[{object_index}].style.{key} must be {expected}")
        if details:
            errors = details[:12]
    return {"valid": not errors, "errors": errors}


def _materialize_lecture_sentences(document: dict[str, Any]) -> None:
    """Keep a stable sentence index for new presentations while preserving old notes."""
    for slide in document.get("slides", []):
        if not isinstance(slide, dict):
            continue
        lecture = slide.get("lecture")
        if isinstance(lecture, dict) and isinstance(lecture.get("sentences"), list):
            slide["notes"] = "".join(str(item.get("text") or "") for item in lecture["sentences"] if isinstance(item, dict))
            lecture.setdefault("cues", [])
            continue
        notes = str(slide.get("notes") or "")
        # Split only at plausible sentence boundaries. In particular, do not
        # split decimal/scientific notation where punctuation has no following space.
        parts = re.split(r"(?<=[.!?])(?=\s+[A-Z0-9“\"'(\[])", notes)
        sentences = [{"id": f"sentence-{index}", "text": text} for index, text in enumerate(parts, start=1) if text.strip()]
        slide["lecture"] = {"sentences": sentences, "cues": []}


def _assessment_validation(document: dict[str, Any]) -> dict[str, Any]:
    errors = sorted(Draft202012Validator(_ASSESSMENT_SCHEMA).iter_errors(document), key=lambda error: list(error.absolute_path))
    messages = [f"{'/'.join(map(str, error.absolute_path))}: {error.message}" for error in errors[:30]]
    if not errors and isinstance(document.get("tasks"), list):
        for index, task in enumerate(document["tasks"]):
            if not isinstance(task, dict) or task.get("type") != "quiz":
                continue
            data = task.get("data") if isinstance(task.get("data"), dict) else {}
            questions = next((data.get(key) for key in ("questionBank", "question_bank", "bank", "questions") if isinstance(data.get(key), list)), None)
            if questions is None and isinstance(data.get("question"), str):
                questions = [data]
            if not isinstance(questions, list) or not questions:
                messages.append(f"tasks/{index}/data: quiz needs at least one supported question.")
                continue
            for question_index, question in enumerate(questions):
                if not isinstance(question, dict):
                    messages.append(f"tasks/{index}/data/{question_index}: quiz question is invalid.")
                    continue
                options = question.get("options")
                answers = question.get("answers", question.get("answer"))
                answers = answers if isinstance(answers, list) else [answers]
                normalized = []
                for answer in answers:
                    if isinstance(answer, int) and not isinstance(answer, bool):
                        normalized.append(answer)
                if not str(question.get("question") or "").strip() or not isinstance(options, list) or len(options) < 2 or any(not isinstance(option, str) for option in options) or not normalized or any(answer < 0 or answer >= len(options) for answer in normalized):
                    messages.append(f"tasks/{index}/data/{question_index}: quiz question/options/answer key is invalid.")
                elif len(set(normalized)) != len(normalized):
                    messages.append(f"tasks/{index}/data/{question_index}: quiz answer key contains duplicate option indexes.")
    return {"valid": not messages, "errors": messages[:30]}


def _source_references(request: ArtifactAuthoringRequest, evidence: list[dict[str, Any]]) -> list[dict[str, Any]]:
    references: list[dict[str, Any]] = []
    supplied = request.source_context.get("sourceReferences", []) if isinstance(request.source_context, dict) else []
    if isinstance(supplied, list):
        references.extend(item for item in supplied if isinstance(item, dict))
    for artifact in request.instructional_artifacts:
        values = artifact.get("sourceReferences") if isinstance(artifact, dict) else None
        if isinstance(values, list):
            references.extend(item for item in values if isinstance(item, dict))
    references.extend(item["citation"] for item in evidence if isinstance(item.get("citation"), dict))
    unique: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in references:
        identity = json.dumps(item, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
        if identity not in seen:
            seen.add(identity)
            unique.append(item)
        if len(unique) >= 40:
            break
    return unique


def _messages(kind: Literal["slideshow", "assessment"], request: ArtifactAuthoringRequest, evidence: list[dict[str, Any]]) -> list[dict[str, str]]:
    skill_path = _PRESENTATION_SKILL if kind == "slideshow" else _ASSESSMENT_SKILL
    instructions = skill_path.read_text(encoding="utf-8")
    context = {
        "request": request.model_dump(exclude={"source_context", "instructional_artifacts", "prior_assignments"}),
        "source_context": request.source_context,
        "library_evidence": evidence,
        "source_rule": "Use only the supplied source evidence for citations. Include stable citation references and preserve attribution and license. Never invent a source or claim a source supports unsupported material.",
        "artifact_independence": "This artifact must be complete and independently usable. No course identifier or association is required. If optional course context is supplied, use it only to tune alignment; never make it a dependency.",
        "quality_rule": "Before returning, self-review objective coverage, scientific correctness, instructional clarity, answer keys, and source support. Return only valid JSON for the requested native Lycium document. Prefer supported native visualizations or task configurations over invented implementations. Do not invent unsupported renderer features.",
        "available_educational_applications": _available_educational_applications(),
        "application_registry_rule": "Use only records marked use_in_slides=true for slide-application objects. Slideshow and Orvane are host/link experiences, not insertable slide objects. Every inserted config and native document must still pass the renderer and artifact validators.",
        "lecture_scene_rule": "For every new Slideshow slide, return lecture.sentences as ordered {id,text} entries. Preserve all substantive notes verbatim across those sentences, including whitespace, so concatenating their text equals notes. Keep text as canonical transcript; only add optional spokenText for a reviewed pronunciation or spoken-delivery override and captionText for an intentional caption difference. Do not change notation in text to influence speech, and do not fabricate timing or word alignment. Return lecture.cues as sentence-start state changes only when a visual change materially helps the explanation. Each cue may target one slide-application lineage and may contain exactly the matching complete document key (atomDocument, moleculeDocument, reactionDocument, or blackboardDocument); never set permissions or application identity in a cue. Keep application lineage IDs stable across the slide and all scene cues. Do not invent intermediate scientific states or cues where no native application supports the concept.",
    }
    if kind == "slideshow" and request.instructional_duration_minutes is not None:
        low = round(request.instructional_duration_minutes * request.narration_proportion * request.speaking_rate_min)
        high = round(request.instructional_duration_minutes * request.narration_proportion * request.speaking_rate_max)
        context["instructional_script_budget"] = {
            "instructionalMinutes": request.instructional_duration_minutes,
            "narrationProportion": request.narration_proportion,
            "speakingRateWordsPerMinute": [request.speaking_rate_min, request.speaking_rate_max],
            "targetScriptWordRange": [low, high],
            "rule": "Planning signal, not a quota. Use a suitable share for explanations and preserve time for demonstrations, calculations, interactions and reflection. Avoid filler. Do not cap slide count to fit one response; if necessary, make coherent successive authoring passes and assemble them.",
        }
    if kind == "slideshow":
        context["required_document_shape"] = {
            "version": 1, "id": "stable-non-empty-id", "title": request.title or "Presentation title",
            "theme": "scientific-blue", "slides": [{"id": "unique-slide-id", "title": "Slide title", "layout": "title-content", "background": "#ffffff", "notes": "Substantive teaching script", "lecture": {"sentences": [{"id": "sentence-1", "text": "Substantive teaching script"}], "cues": []}, "learningObjectives": request.objectives, "objects": [{"id": "unique-object-id", "instanceId": "unique-instance-id", "lineageId": "stable-lineage-id", "type": "text", "x": 80, "y": 150, "width": 1100, "height": 90, "rotation": 0, "layer": 0, "locked": False, "style": {"stroke": "#18345a", "fill": "transparent", "strokeWidth": 0, "opacity": 1, "dash": "solid", "fontSize": 34, "fontWeight": 600, "fontFamily": "sans-serif", "textAlign": "left"}, "text": "Concise visible text"}]}], "assets": [],
        }
    else:
        context["required_document_shape"] = {
            "format": "lycium-assessment", "version": 1, "id": "stable-non-empty-id", "revision": 0,
            "title": request.title or "Assessment title", "description": "", "grading": request.grading,
            **({"passingScore": request.passing_score} if request.grading == "graded" else {}),
            "completionPolicy": "all_tasks", "tasks": [
                {"id": "unique-quiz-task-id", "type": "quiz", "title": "Knowledge check", "instructions": "Choose one answer per question.", "data": {"questions": [{"id": "q1", "question": "A question aligned to supplied instruction", "options": ["Correct answer", "Plausible distractor"], "answers": [0], "feedback": "Explain the reasoning."}]}},
                {"id": "unique-response-task-id", "type": "response", "title": "Explain your reasoning", "instructions": "Show the requested work.", "prompt": "A relevant open-ended prompt", "required": True},
            ],
        }
        context["instructional_artifacts"] = request.instructional_artifacts
        context["prior_assignments"] = request.prior_assignments
    return [
        {"role": "system", "content": instructions + "\n\nFollow the operational skill. Return exactly one JSON object and no markdown."},
        {"role": "user", "content": json.dumps(context, ensure_ascii=False, indent=2)},
    ]


def generate_educational_artifact(
    *, kind: Literal["slideshow", "assessment"], request: ArtifactAuthoringRequest,
    provider_id: str, api_key: str, model: str | None = None,
) -> dict[str, Any]:
    evidence = _library_section_evidence(request)
    search_evidence = _library_evidence(request)
    seen_evidence = {str(row.get("citation", {}).get("passageId")) for row in evidence if isinstance(row.get("citation"), dict)}
    evidence.extend(row for row in search_evidence if not (isinstance(row.get("citation"), dict) and str(row["citation"].get("passageId")) in seen_evidence))
    provider = get_agent_provider(provider_id)
    selected_model = model or provider.get("defaultModel") or SETTINGS.agent_model
    adapter = str(provider.get("generationAdapter") or "openai-chat-completions")
    messages = _messages(kind, request, evidence)
    total_usage: dict[str, int | float] = {}
    response: dict[str, Any] = {}
    document: dict[str, Any] = {}
    validation: dict[str, Any] = {"valid": False, "errors": ["No generation attempt completed."]}
    output_budget = 12_000
    if kind == "slideshow" and request.instructional_duration_minutes is not None:
        output_budget = min(32_000, max(output_budget, round(request.instructional_duration_minutes * 480)))
    for attempt in range(2):
        response = call_agent_model(provider, api_key, messages, str(selected_model), max_output_tokens=output_budget)
        try:
            parsed = json_from_model_text(extract_message_content(response, adapter))
        except (CourseAgentError, ValueError) as exc:
            raise CourseAgentError(f"{kind.title()} authoring returned invalid JSON: {exc}") from exc
        parsed.setdefault("id", f"{kind}-{uuid4()}")
        if kind == "slideshow":
            parsed.setdefault("assets", [])
            _materialize_lecture_sentences(parsed)
            # courseAssociation is optional for standalone documents and is normalized by the web parser.
            validation = _presentation_validation(parsed)
        else:
            parsed.setdefault("revision", 0)
            validation = _assessment_validation(parsed)
        document = parsed
        usage = response.get("usage", {})
        if isinstance(usage, dict):
            for key in ("prompt_tokens", "completion_tokens", "total_tokens"):
                value = usage.get(key)
                if isinstance(value, (int, float)) and not isinstance(value, bool):
                    total_usage[key] = total_usage.get(key, 0) + value
        if validation["valid"]:
            break
        if attempt == 0:
            messages = [*messages, {"role": "assistant", "content": json.dumps(document, ensure_ascii=False)}, {"role": "user", "content": "Repair this draft using only the following deterministic validation findings. Preserve its educational intent; return one complete corrected JSON document only. Findings: " + "; ".join(validation["errors"][:12])}]
    if not validation["valid"]:
        raise CourseAgentError(f"Generated {kind} failed document validation after one repair attempt: " + "; ".join(validation["errors"][:8]))
    title = str(document.get("title") or request.title or "Untitled")
    source_references = _source_references(request, evidence)
    script_report = None
    if kind == "slideshow" and request.instructional_duration_minutes is not None:
        notes = [str(slide.get("notes") or "") for slide in document.get("slides", []) if isinstance(slide, dict)]
        word_count = sum(len(re.findall(r"\b[\w’'-]+\b", note)) for note in notes)
        low = round(request.instructional_duration_minutes * request.narration_proportion * request.speaking_rate_min)
        high = round(request.instructional_duration_minutes * request.narration_proportion * request.speaking_rate_max)
        script_report = {"instructionalMinutes": request.instructional_duration_minutes, "targetWordRange": [low, high], "actualNoteWords": word_count, "withinPlanningRange": low <= word_count <= high}
    return {
        "artifactType": kind,
        "document": document,
        "sourceReferences": source_references,
        "evidenceCount": len(evidence),
        "review": {"status": "needs_human_review", "documentValidation": validation, "title": title, **({"instructionalScriptBudget": script_report} if script_report else {})},
        "usage": total_usage,
        "provider": provider_id,
        "model": str(selected_model),
    }

