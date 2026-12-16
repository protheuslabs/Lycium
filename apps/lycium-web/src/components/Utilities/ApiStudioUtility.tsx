"use client";

import React, { useRef, useState } from "react";
import { Copy, X } from "lucide-react";
import "./apiStudioRefinements.css";

export function ApiStudioUtility() {
  const [method, setMethod] = useState<"GET" | "POST" | "PUT" | "DELETE">("GET");
  const [url, setUrl] = useState("https://jsonplaceholder.typicode.com/todos/1");
  const [headersText, setHeadersText] = useState('{\n  "Content-Type": "application/json"\n}');
  const [bodyText, setBodyText] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [response, setResponse] = useState("");
  const [busy, setBusy] = useState(false);
  const [responseHeaders, setResponseHeaders] = useState<[string, string][]>([]);
  const [copyMessage, setCopyMessage] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  const sendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    setResponse("");
    setResponseHeaders([]);
    const start = performance.now();

    try {
      const target = new URL(url);
      if (target.protocol !== "https:" && target.protocol !== "http:") throw new Error("Use an HTTP or HTTPS endpoint.");
      const headers = headersText.trim() ? JSON.parse(headersText) : {};
      if (!headers || typeof headers !== "object" || Array.isArray(headers)) throw new Error("Headers must be a JSON object.");
      const controller = new AbortController();
      controllerRef.current = controller;
      const res = await fetch(url, {
        method,
        headers,
        body: method === "GET" || method === "DELETE" || !bodyText.trim() ? undefined : bodyText,
        signal: controller.signal,
      });
      setDurationMs(Math.round(performance.now() - start));
      setStatus(`${res.status} ${res.statusText}`);
      setResponseHeaders(Array.from(res.headers.entries()));
      const text = await res.text();
      try {
        setResponse(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponse(text);
      }
    } catch (err) {
      setDurationMs(Math.round(performance.now() - start));
      const cancelled = err instanceof DOMException && err.name === "AbortError";
      setStatus(cancelled ? "Request cancelled" : "Request failed");
      setResponse(cancelled ? "The request was cancelled." : err instanceof Error ? err.message : "Network or CORS error.");
    } finally {
      controllerRef.current = null;
      setBusy(false);
    }
  };

  const copyResponse = async () => {
    try { await navigator.clipboard.writeText(response); setCopyMessage("Copied response"); } catch { setCopyMessage("Clipboard unavailable"); }
    window.setTimeout(() => setCopyMessage(""), 1800);
  };

  return (
    <div className="api-studio">
      <form onSubmit={sendRequest} className="api-studio-request">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as typeof method)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="DELETE">DELETE</option>
        </select>
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/endpoint"
          className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {busy ? "Sending..." : "Send"}
        </button>
        {busy && <button type="button" className="api-studio-cancel" onClick={() => controllerRef.current?.abort()}><X size={14} /> Cancel</button>}
      </form>

      <div className="api-studio-editors">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Headers (JSON)</label>
          <textarea
            rows={4}
            value={headersText}
            onChange={(e) => setHeadersText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Body (JSON / Text)</label>
          <textarea
            rows={4}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            placeholder='{"key": "value"}'
            className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      {status && (
        <section className="api-studio-response">
          <div className="api-studio-response-header">
            <span className={status.startsWith("2") ? "is-success" : "is-error"}>{status}</span>
            {durationMs !== null && <span>{durationMs} ms</span>}
            {copyMessage && <span role="status">{copyMessage}</span>}
            <button type="button" onClick={copyResponse} disabled={!response}><Copy size={14} /> Copy body</button>
          </div>
          {responseHeaders.length > 0 && <details className="api-studio-response-meta"><summary>Response headers ({responseHeaders.length})</summary><dl>{responseHeaders.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></details>}
          <pre>{response}</pre>
        </section>
      )}
    </div>
  );
}
