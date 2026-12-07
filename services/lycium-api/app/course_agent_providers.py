from __future__ import annotations

import json
import re
import shlex
import shutil
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx

from app.config import SETTINGS
from app.course_agent_types import CourseAgentError

from app.course_agent_providers_load_agent_providers import (
    PROVIDERS_PATH,
    RUNTIME_BRIDGE_PATH,
    RETRYABLE_STATUS_CODES,
    TRANSIENT_ERROR_MARKERS,
    ModelRecord,
    load_agent_providers,
    get_agent_provider,
    agent_provider_contract,
    _default_credential,
    _now,
    _provider_model_discovery,
    list_agent_provider_summaries,
    _provider_url,
    _local_endpoint,
    looks_like_local_agent_endpoint,
    _provider_headers,
    _normalize_model_response,
    _static_agent_models,
    _prioritize_models,
    _estimated_parameters_billion,
    assess_agent_model_capability,
    fetch_agent_models,
    _runtime_command_parts,
    _parse_runtime_bridge_output,
    _validate_local_agent_runtime,
)




def _probe_local_agent_runtime_model(provider: dict[str, Any], command: str, model: str) -> None:
    selected_model = model.strip()
    if not selected_model:
        return
    label = str(provider.get("label") or provider.get("id") or "Agent runtime")
    messages = [
        {
            "role": "system",
            "content": "You are checking whether this Lycium runtime model can answer with JSON.",
        },
        {"role": "user", "content": 'Return exactly {"ok": true}.'},
    ]
    try:
        _call_local_agent_runtime(
            provider,
            command,
            messages,
            selected_model,
            timeout_seconds=min(45, SETTINGS.agent_timeout_seconds),
        )
    except CourseAgentError as exc:
        raise CourseAgentError(
            f"{label} selected model {selected_model} failed probe: {exc}",
            trace={**exc.trace, "model": selected_model, "model_probe": True},
        ) from exc


def detect_local_agent_endpoint(provider_id: str) -> tuple[str, list[ModelRecord]] | None:
    provider = get_agent_provider(provider_id)
    if provider.get("generationAdapter") != "ollama-chat":
        return None

    candidates = [
        str(candidate)
        for candidate in provider.get("localEndpointCandidates", [])
        if isinstance(candidate, str) and candidate.strip()
    ]
    for fallback in [provider.get("credentialDefault"), provider.get("baseUrl"), "http://localhost:11434"]:
        fallback_value = str(fallback or "").strip()
        if fallback_value and fallback_value not in candidates:
            candidates.append(fallback_value)

    for endpoint in candidates:
        try:
            return endpoint, fetch_agent_models(provider_id, endpoint)
        except CourseAgentError:
            continue
    return None


def _call_openai_chat_completions(
    provider: dict[str, Any],
    api_key: str,
    messages: list[dict[str, str]],
    model: str,
    *,
    timeout_seconds: float | None = None,
    max_output_tokens: int | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
    }
    if max_output_tokens is not None:
        payload["max_tokens"] = max_output_tokens
    return _post_json(provider, api_key, _provider_url(provider, "chatCompletionsPath"), payload, timeout_seconds=timeout_seconds)


def _call_anthropic_messages(
    provider: dict[str, Any],
    api_key: str,
    messages: list[dict[str, str]],
    model: str,
    *,
    timeout_seconds: float | None = None,
    max_output_tokens: int | None = None,
) -> dict[str, Any]:
    system_content = "\n\n".join(message["content"] for message in messages if message["role"] == "system")
    user_messages = [message for message in messages if message["role"] != "system"]
    payload: dict[str, Any] = {
        "model": model,
        "max_tokens": max_output_tokens or 16000,
        "temperature": 0.2,
        "system": system_content,
        "messages": user_messages,
    }
    return _post_json(provider, api_key, _provider_url(provider, "messagesPath"), payload, timeout_seconds=timeout_seconds)


def _call_gemini_generate_content(
    provider: dict[str, Any],
    api_key: str,
    messages: list[dict[str, str]],
    model: str,
    *,
    timeout_seconds: float | None = None,
    max_output_tokens: int | None = None,
) -> dict[str, Any]:
    system_content = "\n\n".join(message["content"] for message in messages if message["role"] == "system")
    user_content = "\n\n".join(message["content"] for message in messages if message["role"] != "system")
    model_path = model if model.startswith("models/") else f"models/{model}"
    payload: dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": system_content}]},
        "contents": [{"role": "user", "parts": [{"text": user_content}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json", **({"maxOutputTokens": max_output_tokens} if max_output_tokens is not None else {})},
    }
    url = f"{str(provider.get('baseUrl') or '').rstrip('/')}/{model_path}:generateContent"
    return _post_json(provider, api_key, url, payload, timeout_seconds=timeout_seconds)


def _call_ollama_chat(
    provider: dict[str, Any],
    model_or_endpoint: str,
    messages: list[dict[str, str]],
    model: str,
    *,
    timeout_seconds: float | None = None,
    max_output_tokens: int | None = None,
) -> dict[str, Any]:
    base_url = _local_endpoint(provider, model_or_endpoint)
    selected_model = str(model or provider.get("defaultModel") or "").strip()
    if not selected_model:
        raise CourseAgentError("Choose an Ollama model before generating a course.")

    payload: dict[str, Any] = {
        "model": selected_model,
        "messages": messages,
        "stream": False,
        "format": "json",
        "options": {"temperature": 0.2, **({"num_predict": max_output_tokens} if max_output_tokens is not None else {})},
    }
    url = f"{base_url}/{str(provider.get('chatPath') or '/api/chat').lstrip('/')}"
    return _post_json(provider, "", url, payload, timeout_seconds=timeout_seconds)


def _call_local_agent_runtime(
    provider: dict[str, Any],
    runtime_command: str,
    messages: list[dict[str, str]],
    model: str,
    *,
    timeout_seconds: float | None = None,
    max_output_tokens: int | None = None,
) -> dict[str, Any]:
    parts = _runtime_command_parts(runtime_command, provider)
    label = str(provider.get("label") or provider.get("id") or "Agent runtime")
    selected_model = str(model or provider.get("defaultModel") or "").strip()
    payload = {
        "type": "lycium-agent-runtime-generate-v1",
        "providerId": provider.get("id"),
        "runtimeKind": provider.get("runtimeKind"),
        "model": selected_model,
        "messages": messages,
        "responseFormat": "json_object",
        "temperature": 0.2,
    }
    if max_output_tokens is not None:
        payload["maxOutputTokens"] = max_output_tokens
    try:
        result = subprocess.run(
            parts,
            input=json.dumps(payload, ensure_ascii=False),
            text=True,
            capture_output=True,
            timeout=timeout_seconds or SETTINGS.agent_timeout_seconds,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise CourseAgentError(f"{label} bridge generation timed out.") from exc
    except OSError as exc:
        raise CourseAgentError(f"{label} bridge could not be started: {exc}") from exc

    if result.returncode != 0:
        detail = (result.stderr or result.stdout or "").strip()[:500]
        raise CourseAgentError(f"{label} bridge generation failed: {detail or f'exit code {result.returncode}'}")
    payload = _parse_runtime_bridge_output(provider, result.stdout)
    if payload.get("ok") is False:
        detail = str(payload.get("error") or payload.get("message") or "Bridge reported that generation failed.")
        raise CourseAgentError(f"{label} bridge generation failed: {detail}")
    return payload


def _post_json(
    provider: dict[str, Any],
    api_key: str,
    url: str,
    payload: dict[str, Any],
    *,
    timeout_seconds: float | None = None,
) -> dict[str, Any]:
    max_attempts = 3
    attempt_errors: list[dict[str, Any]] = []
    timeout = timeout_seconds or SETTINGS.agent_timeout_seconds

    for attempt in range(1, max_attempts + 1):
        try:
            with httpx.Client(timeout=timeout) as client:
                response = client.post(url, headers=_provider_headers(provider, api_key, content_type=True), json=payload)
                response.raise_for_status()
                return response.json()
        except httpx.HTTPStatusError as exc:
            detail = exc.response.text[:500]
            status_code = exc.response.status_code
            attempt_errors.append({"attempt": attempt, "timeout_seconds": timeout, "status_code": status_code, "detail": detail})
            if status_code in RETRYABLE_STATUS_CODES and attempt < max_attempts:
                time.sleep(0.75 * attempt)
                continue
            trace: dict[str, Any] = {
                "provider_attempts": attempt_errors,
                "provider_http_status": status_code,
                "provider_id": provider.get("id"),
            }
            selected_model = str(payload.get("model") or "").strip()
            if selected_model:
                trace["model"] = selected_model
            raise CourseAgentError(
                f"LLM API rejected the request after {attempt} attempt(s): {detail}",
                trace=trace,
            ) from exc
        except httpx.HTTPError as exc:
            detail = str(exc)
            attempt_errors.append({"attempt": attempt, "timeout_seconds": timeout, "detail": detail})
            is_transient = any(marker in detail.lower() for marker in TRANSIENT_ERROR_MARKERS)
            if is_transient and attempt < max_attempts:
                time.sleep(0.75 * attempt)
                continue
            trace = {
                "provider_attempts": attempt_errors,
                "provider_id": provider.get("id"),
            }
            selected_model = str(payload.get("model") or "").strip()
            if selected_model:
                trace["model"] = selected_model
            raise CourseAgentError(
                f"LLM API request failed after {attempt} attempt(s): {detail}",
                trace=trace,
            ) from exc

    raise CourseAgentError("LLM API request failed without a response.", trace={"provider_attempts": attempt_errors})


def call_agent_model(
    provider: dict[str, Any],
    api_key: str,
    messages: list[dict[str, str]],
    model: str,
    *,
    timeout_seconds: float | None = None,
    max_output_tokens: int | None = None,
) -> dict[str, Any]:
    adapter = provider.get("generationAdapter")
    if adapter == "ollama-chat":
        return _call_ollama_chat(provider, api_key, messages, model, timeout_seconds=timeout_seconds, max_output_tokens=max_output_tokens)
    if adapter == "local-agent-runtime":
        return _call_local_agent_runtime(provider, api_key, messages, model, timeout_seconds=timeout_seconds, max_output_tokens=max_output_tokens)
    if adapter == "anthropic-messages":
        return _call_anthropic_messages(provider, api_key, messages, model, timeout_seconds=timeout_seconds, max_output_tokens=max_output_tokens)
    if adapter == "gemini-generate-content":
        return _call_gemini_generate_content(provider, api_key, messages, model, timeout_seconds=timeout_seconds, max_output_tokens=max_output_tokens)
    return _call_openai_chat_completions(provider, api_key, messages, model, timeout_seconds=timeout_seconds, max_output_tokens=max_output_tokens)


def validate_agent_api_key(
    api_key: str,
    provider_id: str = "openai",
    model: str | None = None,
    *,
    probe_model: bool = False,
) -> list[ModelRecord]:
    provider = get_agent_provider(provider_id)
    if provider.get("generationAdapter") == "local-agent-runtime":
        models = _validate_local_agent_runtime(provider, api_key)
        selected_model = model or provider.get("defaultModel") or (models[0]["id"] if models else SETTINGS.agent_model)
        if selected_model and not any(record["id"] == selected_model for record in models):
            models.insert(0, {"id": str(selected_model), "label": str(selected_model)})
        if probe_model and selected_model:
            _probe_local_agent_runtime_model(provider, api_key, str(selected_model))
        return models

    models = fetch_agent_models(provider_id, api_key)
    if provider.get("generationAdapter") == "ollama-chat":
        selected_model = model or (models[0]["id"] if models else str(provider.get("defaultModel") or SETTINGS.agent_model))
        if selected_model and not any(record["id"] == selected_model for record in models):
            models.insert(0, {"id": str(selected_model), "label": str(selected_model)})
        return models

    selected_model = model or provider.get("defaultModel") or (models[0]["id"] if models else SETTINGS.agent_model)
    if selected_model and not any(record["id"] == selected_model for record in models):
        models.insert(0, {"id": str(selected_model), "label": str(selected_model)})
    return models
