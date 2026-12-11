"use client";

import React, { useState } from "react";

export function ApiStudioUtility() {
  const [method, setMethod] = useState<"GET" | "POST" | "PUT" | "DELETE">("GET");
  const [url, setUrl] = useState("https://jsonplaceholder.typicode.com/todos/1");
  const [headersText, setHeadersText] = useState('{\n  "Content-Type": "application/json"\n}');
  const [bodyText, setBodyText] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [response, setResponse] = useState("");
  const [busy, setBusy] = useState(false);

  const sendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    setResponse("");
    const start = performance.now();

    try {
      const headers = headersText.trim() ? JSON.parse(headersText) : {};
      const res = await fetch(url, {
        method,
        headers,
        body: method === "GET" || method === "DELETE" || !bodyText.trim() ? undefined : bodyText,
      });
      setDurationMs(Math.round(performance.now() - start));
      setStatus(`${res.status} ${res.statusText}`);
      const text = await res.text();
      try {
        setResponse(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponse(text);
      }
    } catch (err) {
      setDurationMs(Math.round(performance.now() - start));
      setStatus("Request failed");
      setResponse(err instanceof Error ? err.message : "Network or CORS error.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={sendRequest} className="flex flex-wrap gap-2">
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
      </form>

      <div className="grid gap-4 md:grid-cols-2">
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
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Status: {status}</span>
            {durationMs !== null && <span className="text-slate-500">{durationMs} ms</span>}
          </div>
          <pre className="max-h-80 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs dark:bg-slate-950">
            {response}
          </pre>
        </div>
      )}
    </div>
  );
}
