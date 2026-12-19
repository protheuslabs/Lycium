"use client";

import React, { useMemo, useRef, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { PanelIconButton, PanelStatusStrip, PanelToolbar } from "./CodeStudioPanelPrimitives";

export interface CodeStudioNetworkEntry {
  method: string;
  url: string;
  status?: number;
  durationMs: number;
  contentType?: string;
  error?: string;
  time: string;
}

export function CodeStudioNetworkPanel({ entries, onClear }: { entries: CodeStudioNetworkEntry[]; onClear: () => void }) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const visible = useMemo(() => entries.filter((entry) => !query.trim() || `${entry.method} ${entry.url} ${entry.status ?? ""} ${entry.error ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())), [entries, query]);

  return <section className="cp-network-panel cp-dock-panel" aria-label="Network Inspector">
    <PanelToolbar label="Network inspector controls" className={`cp-network-toolbar${searchOpen ? " is-search-open" : ""}`}>
      <div className={`cs-panel-search cp-network-search${searchOpen ? " is-open" : ""}`}><input ref={searchRef} type="search" aria-label="Search network requests" placeholder="Filter requests" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <PanelIconButton label={searchOpen ? "Close network search" : "Search network requests"} onClick={() => { setSearchOpen((open) => !open); if (!searchOpen) window.setTimeout(() => searchRef.current?.focus(), 0); }}><Search size={14} /></PanelIconButton>
      <PanelIconButton label="Clear network requests" disabled={!entries.length} onClick={onClear}><Trash2 size={14} /></PanelIconButton>
    </PanelToolbar>
    <div className="cp-network-rows" role="log" aria-label="Network requests" aria-live="polite" aria-relevant="additions text">
      {visible.length ? visible.map((request, index) => <article key={`${request.time}-${request.method}-${request.url}-${index}`} className={request.error ? "is-error" : ""}>
        <span className="cp-network-status" title={request.error ?? (request.status ? `HTTP ${request.status}` : request.method === "RESOURCE" ? "Resource timing only; HTTP status unavailable" : "Status unavailable")}>{request.status ?? (request.error ? "ERR" : "—")}</span>
        <code className="cp-network-method">{request.method}</code>
        <code className="cp-network-url" title={request.url}>{request.url}</code>
        <time>{request.time}</time>
        <small>{request.durationMs} ms{request.contentType ? ` · ${request.contentType}` : ""}{request.error ? ` · ${request.error}` : ""}</small>
      </article>) : <div className="cp-console-empty">{query.trim() ? "No requests match this filter." : "No preview requests captured."}</div>}
    </div>
    <PanelStatusStrip className="cp-network-status-strip"><span>{entries.length} request{entries.length === 1 ? "" : "s"}</span><span>{entries.filter((entry) => entry.error || (entry.status ?? 0) >= 400).length} failed</span></PanelStatusStrip>
  </section>;
}
