"use client";

import React, { useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { PanelIconButton, PanelStatusStrip, PanelToolbar } from "./CodeStudioPanelPrimitives";

export interface CodeStudioProblem {
  id: string;
  kind: string;
  location: string;
  message: string;
  severity: "error" | "warning";
  onSelect: () => void;
}

export function CodeStudioProblemsPanel({ problems, serviceError }: { problems: CodeStudioProblem[]; serviceError: string }) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const visible = useMemo(() => problems.filter((item) => !query.trim() || `${item.kind} ${item.location} ${item.message}`.toLowerCase().includes(query.trim().toLowerCase())), [problems, query]);
  const errors = problems.filter((item) => item.severity === "error").length;
  const warnings = problems.length - errors;

  return <section className="cp-problems-panel cp-dock-panel" aria-label="Problems">
    <PanelToolbar label="Problems controls" className={`cp-problems-toolbar${searchOpen ? " is-search-open" : ""}`}>
      <div className={`cs-panel-search cp-problems-search${searchOpen ? " is-open" : ""}`}><input ref={searchRef} type="search" aria-label="Search problems" placeholder="Filter problems" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <PanelIconButton label={searchOpen ? "Close problems search" : "Search problems"} onClick={() => { setSearchOpen((open) => !open); if (!searchOpen) window.setTimeout(() => searchRef.current?.focus(), 0); }}><Search size={14} /></PanelIconButton>
    </PanelToolbar>
    <div className="cp-problem-rows" role="list" aria-label="Problem list">
      {visible.map((item) => <button type="button" role="listitem" key={item.id} className={`cp-problem-row is-${item.severity}`} onClick={item.onSelect}>
        <span className="cp-problem-severity" aria-label={item.severity}>{item.severity === "error" ? "×" : "!"}</span>
        <span className="cp-problem-kind">{item.kind}</span>
        <code className="cp-problem-location">{item.location}</code>
        <span className="cp-problem-message">{item.message}</span>
      </button>)}
      {!visible.length && <div className="cp-console-empty">{serviceError ? `TypeScript service: ${serviceError}` : query.trim() ? "No problems match this filter." : "No problems found."}</div>}
    </div>
    <PanelStatusStrip className="cp-problems-status"><span>{problems.length} problem{problems.length === 1 ? "" : "s"}</span><span>{errors} error{errors === 1 ? "" : "s"}</span><span>{warnings} warning{warnings === 1 ? "" : "s"}</span>{serviceError && <span title={serviceError}>Service limited</span>}</PanelStatusStrip>
  </section>;
}
