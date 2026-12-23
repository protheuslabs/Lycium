"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Search, Trash2 } from "lucide-react";
import { PanelIconButton, PanelOverflowMenu, PanelStatusStrip, PanelToolbar } from "./CodeStudioPanelPrimitives";

export interface BuildOutputEntry {
  level: "info" | "warning" | "error";
  text: string;
  time: string;
  fileName?: string;
  line?: number;
}

export function CodeStudioBuildOutput({ entries, buildState, onClear, onOpenLocation, diagnostics }: {
  entries: BuildOutputEntry[];
  buildState: "building" | "complete" | "failed" | "idle";
  onClear: () => void;
  onOpenLocation: (entry: BuildOutputEntry) => void;
  diagnostics?: React.ReactNode;
}) {
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const outputRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const visible = useMemo(() => entries.filter((entry) => !query.trim() || `${entry.text} ${entry.fileName ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())), [entries, query]);

  useEffect(() => { if (autoScroll && outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight; }, [autoScroll, visible]);

  const copy = () => { void navigator.clipboard?.writeText(entries.map((entry) => `[${entry.time}] ${entry.level.toUpperCase()} ${entry.fileName ? `${entry.fileName}${entry.line ? `:${entry.line}` : ""} ` : ""}${entry.text}`).join("\n")); };
  const errors = entries.filter((entry) => entry.level === "error").length;
  const warnings = entries.filter((entry) => entry.level === "warning").length;

  return <section className="cp-build-output cp-dock-panel" aria-label="Build Output">
    <PanelToolbar label="Build output controls" className={`cp-build-toolbar${searchOpen ? " is-search-open" : ""}`}>
      <span className={`cp-build-state is-${buildState}`}><i aria-hidden="true" />{buildState === "building" ? "Building" : buildState === "failed" ? "Failed" : buildState === "complete" ? "Ready" : "Idle"}</span>
      <div className={`cs-panel-search cp-build-search${searchOpen ? " is-open" : ""}`}><input ref={searchRef} type="search" aria-label="Search build output" placeholder="Filter output" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <PanelIconButton label={searchOpen ? "Close build search" : "Search build output"} onClick={() => { setSearchOpen((open) => !open); if (!searchOpen) window.setTimeout(() => searchRef.current?.focus(), 0); }} className="cp-build-search-toggle"><Search size={14} /></PanelIconButton>
      <PanelIconButton label="Copy build output" onClick={copy} disabled={!entries.length} className="cp-build-copy"><Copy size={14} /></PanelIconButton>
      <PanelIconButton label="Clear build output" onClick={onClear} disabled={!entries.length}><Trash2 size={14} /></PanelIconButton>
      <PanelOverflowMenu label="Build output settings and actions">
        {diagnostics && <button type="button" className="cs-panel-overflow-item" onClick={event => { setDiagnosticsOpen(open => !open); event.currentTarget.closest("details")?.removeAttribute("open"); }}>{diagnosticsOpen ? "Hide build diagnostics" : "Show build diagnostics"}</button>}
        <label className="cs-panel-overflow-item"><input type="checkbox" checked={autoScroll} onChange={(event) => setAutoScroll(event.target.checked)} />Auto-scroll</label>
        <button type="button" className="cs-panel-overflow-item" onClick={copy} disabled={!entries.length}><Copy size={13} />Copy output</button>
        <button type="button" className="cs-panel-overflow-item" onClick={onClear} disabled={!entries.length}><Trash2 size={13} />Clear output</button>
      </PanelOverflowMenu>
    </PanelToolbar>
    <div className="cp-build-log" ref={outputRef} role="log" aria-label="Build events" aria-live="polite" aria-relevant="additions text">
      {visible.length ? visible.map((entry, index) => <article key={`${entry.time}-${index}`} className={`cp-build-event is-${entry.level}`}>
        <time>{entry.time}</time>
        <span className="cp-build-event-indicator" aria-label={entry.level}>{entry.level === "error" ? "×" : entry.level === "warning" ? "!" : "·"}</span>
        <span className="cp-build-event-message">{entry.text}</span>
        {entry.fileName && <button type="button" className="cp-console-source" onClick={() => onOpenLocation(entry)}>{entry.fileName}{entry.line ? `:${entry.line}` : ""}</button>}
      </article>) : <div className="cp-console-empty">{query.trim() ? "No build events match this filter." : "Build events will appear here when the preview compiles."}</div>}
    </div>
    {diagnostics && <div className="cp-build-diagnostics" hidden={!diagnosticsOpen}><button type="button" className="cp-btn" onClick={() => setDiagnosticsOpen(false)}>Close build diagnostics</button>{diagnostics}</div>}
    <PanelStatusStrip className="cp-build-status"><span>{entries.length} event{entries.length === 1 ? "" : "s"}</span><span>{warnings} warning{warnings === 1 ? "" : "s"}</span><span>{errors} error{errors === 1 ? "" : "s"}</span><span className="cp-console-autoscroll">{autoScroll ? "Auto-scroll" : "Paused"}</span></PanelStatusStrip>
  </section>;
}
