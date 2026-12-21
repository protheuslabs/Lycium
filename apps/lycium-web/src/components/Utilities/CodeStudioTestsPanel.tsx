"use client";

import { useEffect, useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { createStudioTestReport, runStudioTests, type StudioTestProgress, type StudioTestResult } from "./codeStudioTests";
import { discoverStudioTests } from "../../runtime/codeStudioTestDiscovery";

export function CodeStudioTestsPanel({ project, onLocation }: { project: SandboxProject; onLocation: (location: { fileName: string; line: number; column: number }) => void }) {
  const entries = discoverStudioTests(project);
  const [entry, setEntry] = useState("");
  const [results, setResults] = useState<StudioTestResult[] | null>(null);
  const [report, setReport] = useState<ReturnType<typeof createStudioTestReport> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<StudioTestProgress | null>(null);
  const [watch, setWatch] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;
  const runSequence = useRef(0);
  useEffect(() => () => controller.current?.abort(), []);
  const run = async (nameFilter = "") => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const sequence = ++runSequence.current;
    setBusy(true); setError(""); setResults(null); setReport(null); setProgress(null);
    const startedAt = Date.now();
    try {
      const results = await runStudioTests(projectRef.current, entry || "*", current.signal, nameFilter, update => {
        if (sequence === runSequence.current && !current.signal.aborted) setProgress(update);
      });
      if (sequence !== runSequence.current || current.signal.aborted) return;
      setResults(results); setReport(createStudioTestReport(project.id, results, startedAt, Date.now()));
    }
    catch (cause) { if (sequence === runSequence.current && !current.signal.aborted) setError(cause instanceof Error ? cause.message : "Test run failed."); }
    finally { if (sequence === runSequence.current) { setBusy(false); controller.current = null; } }
  };
  useEffect(() => {
    if (!watch || !entries.length) return;
    // Cancel stale work immediately; debounce compilation until edits settle.
    controller.current?.abort();
    ++runSequence.current;
    setBusy(false);
    const timer = window.setTimeout(() => { void run(); }, 500);
    return () => window.clearTimeout(timer);
    // Project identity changes only when the authoritative project changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch, project.files, project.browserPackageLock, entry]);
  return <section className="cp-dock-panel cp-history-panel" aria-label="Project tests">
    <header><strong>Project tests</strong></header>
    <p>Local JS and TS tests support <code>describe</code>, <code>test.each</code>, hooks and <code>assert</code>. Network access is disabled.</p>
    <label>Test file <select value={entry} onChange={event => setEntry(event.target.value)}>
      <option value="">{entries.length ? "All test files" : "Create a .test.ts or .spec.js file"}</option>
      {entries.map(file => <option key={file.fileId} value={file.path}>{file.path}</option>)}
    </select></label>
    <button type="button" className="cp-btn" disabled={busy || !entries.length} onClick={() => { void run(); }}>Run tests</button>
    <label><input type="checkbox" checked={watch} disabled={!entries.length} onChange={event => setWatch(event.target.checked)} />Watch project changes</label>
    <button type="button" className="cp-btn" disabled={!busy && !watch} onClick={() => { setWatch(false); controller.current?.abort(); }}>Cancel tests</button>
    {busy && <p role="status">{progress ? `Running ${progress.completed} of ${progress.total}${progress.latest ? ` · ${progress.latest}` : ""}` : "Preparing tests…"}</p>}
    {error && <p role="alert">{error}</p>}
    {results && <><p role="status">{results.filter(item => item.passed && !item.skipped).length} passed · {results.filter(item => !item.passed && !item.skipped).length} failed{results.some(item => item.skipped) ? ` · ${results.filter(item => item.skipped).length} skipped` : ""}</p>
      {report && <button type="button" className="cp-btn" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
        const link = document.createElement("a"); link.href = url; link.download = "code-studio-test-report.json"; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Export JSON report</button>}
      {results.map((item, index) => <div key={index}>{item.skipped ? "SKIP" : item.passed ? "PASS" : "FAIL"} · {item.name} · {item.durationMs ?? 0}ms
        <button type="button" disabled={busy || !item.id || item.skipped} onClick={() => { void run(item.id); }}>Rerun test</button>
        {item.location && <button type="button" onClick={() => item.location && onLocation(item.location)}>{item.location.fileName}:{item.location.line}:{item.location.column}</button>}
        {item.error && <pre>{item.error}</pre>}</div>)}</>}
  </section>;
}
