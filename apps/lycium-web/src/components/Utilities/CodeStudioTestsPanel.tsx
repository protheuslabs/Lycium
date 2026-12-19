"use client";

import { useEffect, useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { createStudioTestReport, runStudioTests, type StudioTestResult } from "./codeStudioTests";

export function CodeStudioTestsPanel({ project, onLocation }: { project: SandboxProject; onLocation: (location: { fileName: string; line: number; column: number }) => void }) {
  const entries = project.files.filter(file => /(?:\.test|\.spec)\.[cm]?[jt]sx?$/.test(file.name));
  const [entry, setEntry] = useState("");
  const [results, setResults] = useState<StudioTestResult[] | null>(null);
  const [report, setReport] = useState<ReturnType<typeof createStudioTestReport> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const run = async (nameFilter = "") => {
    const current = new AbortController();
    controller.current = current;
    setBusy(true); setError(""); setResults(null); setReport(null);
    const startedAt = Date.now();
    try {
      const results = await runStudioTests(project, entry || "*", current.signal, nameFilter);
      setResults(results); setReport(createStudioTestReport(project.id, results, startedAt, Date.now()));
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Test run failed."); }
    finally { setBusy(false); controller.current = null; }
  };
  return <section className="cp-dock-panel cp-history-panel" aria-label="Project tests">
    <header><strong>Project tests</strong></header>
    <p>Local JS and TS tests support <code>describe</code>, <code>test</code>, <code>beforeEach</code>, <code>afterEach</code> and <code>assert.equal</code>. Network access is disabled.</p>
    <label>Test file <select value={entry} onChange={event => setEntry(event.target.value)}>
      <option value="">{entries.length ? "All test files" : "Create a .test.ts or .spec.js file"}</option>
      {entries.map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
    </select></label>
    <button type="button" className="cp-btn" disabled={busy || !entries.length} onClick={() => { void run(); }}>Run tests</button>
    <button type="button" className="cp-btn" disabled={!busy} onClick={() => controller.current?.abort()}>Cancel tests</button>
    {error && <p role="alert">{error}</p>}
    {results && <><p role="status">{results.filter(item => item.passed).length} passed · {results.filter(item => !item.passed).length} failed</p>
      {report && <button type="button" className="cp-btn" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
        const link = document.createElement("a"); link.href = url; link.download = "code-studio-test-report.json"; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Export JSON report</button>}
      {results.map((item, index) => <div key={index}>{item.passed ? "PASS" : "FAIL"} · {item.name} · {item.durationMs ?? 0}ms
        <button type="button" disabled={busy || !item.id} onClick={() => { void run(item.id); }}>Rerun test</button>
        {item.location && <button type="button" onClick={() => item.location && onLocation(item.location)}>{item.location.fileName}:{item.location.line}:{item.location.column}</button>}
        {item.error && <pre>{item.error}</pre>}</div>)}</>}
  </section>;
}
