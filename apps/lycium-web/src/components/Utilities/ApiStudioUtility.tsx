"use client";

import React, { useEffect, useRef, useState } from "react";
import { Copy, X } from "lucide-react";
import "./apiStudioRefinements.css";
import { parseApiHeaders, apiRequestBody } from "./apiStudioRequest";

export function ApiStudioUtility() {
  const [method, setMethod] = useState<"GET" | "HEAD" | "OPTIONS" | "POST" | "PUT" | "PATCH" | "DELETE">("GET");
  const [url, setUrl] = useState("https://jsonplaceholder.typicode.com/todos/1");
  const [headersText, setHeadersText] = useState('{\n  "Content-Type": "application/json"\n}');
  const [bodyText, setBodyText] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [response, setResponse] = useState("");
  const [rawResponse, setRawResponse] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [responseHeaders, setResponseHeaders] = useState<[string, string][]>([]);
  const [copyMessage, setCopyMessage] = useState("");
  const [responseTab, setResponseTab] = useState<"body" | "raw" | "headers">("body");
  const controllerRef = useRef<AbortController | null>(null);
  useEffect(() => () => controllerRef.current?.abort(), []);

  const sendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (controllerRef.current) return;
    setBusy(true);
    setStatus(null);
    setDurationMs(null);
    setRawResponse(null);
    setCopyMessage("");
    setResponse("");
    setResponseHeaders([]);
    setResponseTab("body");
    const start = performance.now();

    try {
      const target = new URL(url);
      if (target.protocol !== "https:" && target.protocol !== "http:") throw new Error("Use an HTTP or HTTPS endpoint.");
      const headers = parseApiHeaders(headersText);
      const controller = new AbortController();
      controllerRef.current = controller;
      const res = await fetch(url, {
        method,
        headers,
        body: apiRequestBody(method, bodyText),
        signal: controller.signal,
      });
      setStatus(`${res.status} ${res.statusText}`);
      setResponseHeaders(Array.from(res.headers.entries()));
      const text = await res.text();
      setRawResponse(text);
      setDurationMs(Math.round(performance.now() - start));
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
    try { await navigator.clipboard.writeText(rawResponse ?? ""); setCopyMessage("Copied response"); } catch { setCopyMessage("Clipboard unavailable"); }
    window.setTimeout(() => setCopyMessage(""), 1800);
  };

  return (
    <div className="api-studio">
      <form onSubmit={sendRequest} className="api-studio-request">
        <select aria-label="HTTP method"
          value={method}
          onChange={(e) => setMethod(e.target.value as typeof method)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="GET">GET</option>
          <option value="HEAD">HEAD</option>
          <option value="OPTIONS">OPTIONS</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="PATCH">PATCH</option>
          <option value="DELETE">DELETE</option>
        </select>
        <input
          aria-label="Request URL"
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
          <label htmlFor="api-studio-headers" className="mb-1 block text-xs font-medium text-slate-500">Headers (JSON)</label>
          <textarea
            id="api-studio-headers"
            rows={4}
            value={headersText}
            onChange={(e) => setHeadersText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label htmlFor="api-studio-body" className="mb-1 block text-xs font-medium text-slate-500">Body (JSON / Text)</label>
          <textarea
            id="api-studio-body"
            disabled={method === "GET" || method === "HEAD"}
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
            <button type="button" onClick={copyResponse} disabled={rawResponse === null || !rawResponse.length}><Copy size={14} /> Copy raw body</button>
          </div>
          <div className="api-studio-response-tabs" role="group" aria-label="Response view">
            <button type="button" aria-pressed={responseTab === "body"} onClick={() => setResponseTab("body")}>Body</button>
            <button type="button" disabled={rawResponse === null} aria-pressed={responseTab === "raw"} onClick={() => setResponseTab("raw")}>Raw body</button>
            <button type="button" aria-pressed={responseTab === "headers"} onClick={() => setResponseTab("headers")}>Headers ({responseHeaders.length})</button>
          </div>
          {responseTab !== "headers" ? <pre>{responseTab === "raw" ? rawResponse || "No response body." : response || "No response body."}</pre> : <div className="api-studio-response-meta">{responseHeaders.length ? <dl>{responseHeaders.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl> : <p>No response headers are available. Browser CORS rules may limit exposed headers.</p>}</div>}
        </section>
      )}
    </div>
  );
}
