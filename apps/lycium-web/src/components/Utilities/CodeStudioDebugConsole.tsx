"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Search, Trash2 } from "lucide-react";
import type { ConsoleEntry } from "./codePlaygroundHelpers";
import { groupCodeStudioConsoleEntries, parseStructuredCodeStudioValue } from "../../runtime/codeStudioConsole";
import { PanelIconButton, PanelOverflowMenu, PanelStatusStrip, PanelToolbar } from "./CodeStudioPanelPrimitives";

function errorStackSummary(text: string): { summary: string; stack: string } | null {
  if (!text.includes("\n") || !/^(?:[\w.]*Error|Error|TypeError|ReferenceError|SyntaxError)(?::|$)/.test(text.trim())) return null;
  const [summary, ...lines] = text.trim().split("\n");
  return { summary, stack: lines.join("\n") };
}

export function CodeStudioDebugConsole({
  entries,
  clearOnRun,
  onClearOnRunChange,
  onClear,
  onOpenLocation,
  onCommand,
}: {
  entries: ConsoleEntry[];
  clearOnRun: boolean;
  onClearOnRunChange: (value: boolean) => void;
  onClear: () => void;
  onOpenLocation: (entry: ConsoleEntry) => void;
  onCommand: (command: string) => void;
}) {
  const [level, setLevel] = useState<"all" | ConsoleEntry["level"]>("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const visible = useMemo(() => entries.filter((entry) => (level === "all" || entry.level === level) && (!query.trim() || `${entry.text} ${entry.fileName ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()))), [entries, level, query]);
  const grouped = useMemo(() => groupCodeStudioConsoleEntries(visible), [visible]);

  useEffect(() => {
    if (autoScroll && outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [autoScroll, grouped]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = command.trim();
    if (!value) return;
    setHistory((items) => [value, ...items.filter((item) => item !== value)].slice(0, 50));
    setHistoryIndex(-1);
    onCommand(value);
    setCommand("");
  };
  const copy = () => { void navigator.clipboard?.writeText(entries.map((entry) => `[${entry.time}] ${entry.level.toUpperCase()} ${entry.fileName ? `${entry.fileName}${entry.line ? `:${entry.line}` : ""} ` : ""}${entry.text}`).join("\n")); };
  const warnings = entries.filter((entry) => entry.level === "warn").length;
  const errors = entries.filter((entry) => entry.level === "error").length;

  return <section className="cp-debug-console cp-dock-panel" aria-label="Debug Console">
    <PanelToolbar label="Debug Console controls" className={`cp-console-toolbar${searchOpen ? " is-search-open" : ""}`}>
      <PanelIconButton label="Clear console" onClick={onClear} disabled={!entries.length}><Trash2 size={14} /></PanelIconButton>
      <div className={`cs-panel-search cp-console-search${searchOpen ? " is-open" : ""}`}>
        <input ref={searchRef} type="search" aria-label="Search debug console" placeholder="Filter output" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <PanelIconButton label={searchOpen ? "Close console search" : "Search console"} onClick={() => { setSearchOpen((open) => !open); if (!searchOpen) window.setTimeout(() => searchRef.current?.focus(), 0); }} className="cp-console-search-toggle"><Search size={14} /></PanelIconButton>
      <select aria-label="Filter console severity" value={level} onChange={(event) => setLevel(event.target.value as typeof level)}>
        <option value="all">All levels</option><option value="log">Logs</option><option value="info">Info</option><option value="warn">Warnings</option><option value="error">Errors</option>
      </select>
      <PanelIconButton label="Copy console output" onClick={copy} disabled={!entries.length} className="cp-console-copy"><Copy size={14} /></PanelIconButton>
      <PanelOverflowMenu label="Console settings and actions">
        <label className="cs-panel-overflow-item"><input type="checkbox" checked={clearOnRun} onChange={(event) => onClearOnRunChange(event.target.checked)} />Clear on run</label>
        <label className="cs-panel-overflow-item"><input type="checkbox" checked={autoScroll} onChange={(event) => setAutoScroll(event.target.checked)} />Auto-scroll</label>
        <button type="button" className="cs-panel-overflow-item" onClick={copy} disabled={!entries.length}><Copy size={13} />Copy output</button>
      </PanelOverflowMenu>
    </PanelToolbar>
    <div className="cp-console-logs" ref={outputRef} role="log" aria-label="Preview console messages" aria-live="polite" aria-relevant="additions text">
      {!entries.length ? <div className="cp-console-empty">Run the preview to see console output.</div> : !grouped.length ? <div className="cp-console-empty">No messages match this filter.</div> : grouped.map((entry, index) => {
        const structured = parseStructuredCodeStudioValue(entry.text);
        const stack = entry.level === "error" ? errorStackSummary(entry.text) : null;
        const summary = stack?.summary ?? entry.text.split("\n")[0];
        return <article key={`${entry.time}-${entry.level}-${index}`} className={`cp-console-entry is-${entry.level}`}>
          <time className="cp-console-time">{entry.time}</time>
          <span className="cp-console-message">
            {entry.frames?.length ? <details className="cp-console-structured" open><summary>{summary}</summary>{entry.frames.map((frame, frameIndex) => <button key={frameIndex} type="button" className="cp-console-source" onClick={() => onOpenLocation({ ...entry, fileName: frame.fileName, line: frame.line, column: frame.column })}>{frame.fileName}:{frame.line}:{frame.column}</button>)}</details>
              : stack ? <details className="cp-console-structured cp-console-error-stack"><summary>{summary}</summary><pre>{entry.text}</pre></details>
              : structured ? <details className="cp-console-structured"><summary>{Array.isArray(structured) ? `Array(${structured.length})` : `Object · ${Object.keys(structured).length} keys`}</summary><pre>{JSON.stringify(structured, null, 2)}</pre></details>
                : <span>{entry.text}</span>}
            {entry.repeatCount > 1 && <span className="cp-console-repeat" aria-label={`${entry.repeatCount} repeated messages`}>×{entry.repeatCount}</span>}
          </span>
          {entry.fileName && <button type="button" onClick={() => onOpenLocation(entry)} className="cp-console-source">{entry.fileName}{entry.line ? `:${entry.line}` : ""}</button>}
        </article>;
      })}
    </div>
    <form className="cp-console-repl" onSubmit={submit}>
      <span aria-hidden="true">›</span>
      <input ref={inputRef} type="text" value={command} onChange={(event) => setCommand(event.target.value)} onKeyDown={(event) => {
        if (event.key === "ArrowUp" && history.length) { event.preventDefault(); const next = Math.min(history.length - 1, historyIndex + 1); setHistoryIndex(next); setCommand(history[next]); }
        else if (event.key === "ArrowDown") { event.preventDefault(); const next = historyIndex - 1; setHistoryIndex(next); setCommand(next >= 0 ? history[next] : ""); }
      }} placeholder="Evaluate JavaScript in the preview" aria-label="Debug Console input" autoComplete="off" spellCheck={false} />
      <span className="cp-console-repl-hint">Enter to evaluate</span>
    </form>
    <PanelStatusStrip className="cp-console-status"><span>{entries.length} message{entries.length === 1 ? "" : "s"}</span><span>{warnings} warning{warnings === 1 ? "" : "s"}</span><span>{errors} error{errors === 1 ? "" : "s"}</span><span className="cp-console-autoscroll">{autoScroll ? "Auto-scroll" : "Paused"}</span></PanelStatusStrip>
  </section>;
}
