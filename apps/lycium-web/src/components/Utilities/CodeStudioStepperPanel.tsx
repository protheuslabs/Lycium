"use client";
import { useEffect, useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import type { StepCommand, StepResult } from "../../runtime/codeStudioStepper";

export function CodeStudioStepperPanel({ project, onLocation }: {
  project: SandboxProject; onLocation: (location: { fileName: string; line: number; column: number }) => void;
}) {
  const files = project.files.filter(file => file.lang === "js" && !file.content.startsWith("data:"));
  const [selected, setSelected] = useState("");
  const file = files.find(item => item.name === selected) ?? files[0];
  const [allFiles, setAllFiles] = useState(false);
  const [points, setPoints] = useState("");
  const [condition, setCondition] = useState("");
  const [watches, setWatches] = useState("");
  const [result, setResult] = useState<StepResult | null>(null);
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    worker.current?.terminate(); worker.current = null;
    if (timeout.current) clearTimeout(timeout.current);
    setBusy(false); setResult(null);
  };
  useEffect(() => () => { worker.current?.terminate(); if (timeout.current) clearTimeout(timeout.current); }, []);
  const sourceSignature = JSON.stringify(files.map(item => [item.name, item.content]));
  useEffect(() => { stop(); }, [file?.id, sourceSignature, allFiles]);
  const run = (command: StepCommand) => {
    if (!file) return;
    if (command === "start") { worker.current?.terminate(); worker.current = null; }
    if (!worker.current) {
      const current = new Worker(new URL("../../runtime/codeStudioStepper.worker.ts", import.meta.url));
      worker.current = current;
      current.onmessage = (event: MessageEvent<StepResult>) => {
        if (timeout.current) clearTimeout(timeout.current);
        setBusy(false); setResult(event.data);
      };
      current.onerror = () => { if (timeout.current) clearTimeout(timeout.current); setBusy(false); setResult({ state: "error", error: "Debug worker failed." }); current.terminate(); worker.current = null; };
    }
    setBusy(true);
    timeout.current = setTimeout(() => {
      worker.current?.terminate(); worker.current = null; setBusy(false);
      setResult({ state: "limit", error: "Debug worker timed out." });
    }, 5000);
    const lines = points.split(",").map(value => value.trim()).filter(Boolean);
    const fileBreakpoints = lines.flatMap(value => {
      const match = value.match(/^(.*):(\d+)$/);
      const line = Number(match ? match[2] : value);
      return Number.isInteger(line) && line > 0 ? [{ fileName: match ? match[1] : file.name, line }] : [];
    });
    worker.current.postMessage({ command, source: command === "start" && !allFiles ? file.content : undefined,
      scripts: command === "start" && allFiles ? files.map(item => ({ fileName: item.name, source: item.content })) : undefined,
      breakpoints: allFiles ? [] : fileBreakpoints.filter(point => point.fileName === file.name).map(point => point.line),
      fileBreakpoints: allFiles ? fileBreakpoints : [], condition, watches: watches.split(",").map(value => value.trim()).filter(Boolean) });
  };
  const paused = result?.state === "paused";
  return <section className="cp-dock-panel cp-history-panel" aria-label="JavaScript step debugger">
    <header><strong>JavaScript step debugger</strong></header>
    <p>Isolated classic scripts, executed in file order when debugging all files. No DOM, imports, or browser APIs. This does not pause the live preview.</p>
    <label><input type="checkbox" checked={allFiles} onChange={event => setAllFiles(event.target.checked)} /> Debug all JavaScript files</label>
    <label>Source <select value={file?.name ?? ""} onChange={event => setSelected(event.target.value)}>
      {!files.length && <option value="">No JavaScript files</option>}
      {files.map(item => <option key={item.id} value={item.name}>{item.name}</option>)}
    </select></label>
    <label>Breakpoint lines <input value={points} onChange={event => setPoints(event.target.value)} placeholder={allFiles ? "main.js:3, utils.js:8" : "3, 8"} /></label>
    <label>Condition <input value={condition} onChange={event => setCondition(event.target.value)} placeholder="count >= 3" /></label>
    <p>Optional condition: one variable compared with a literal.</p>
    <label>Watch expressions <input value={watches} onChange={event => setWatches(event.target.value)} placeholder="count, total / 2" /></label>
    <div>{(["start", "continue", "into", "over", "out"] as const).map(command => <button className="cp-btn" key={command} type="button" disabled={busy || !file || (command !== "start" && !paused)}
      onClick={() => run(command)}>{({ start: "Start debugging", continue: "Continue", into: "Step into", over: "Step over", out: "Step out" })[command]}</button>)}
      <button className="cp-btn" type="button" onClick={stop}>Stop</button></div>
    {result && <><p role="status">{result.state}{result.line ? ` · ${result.fileName ? `${result.fileName} · ` : ""}Line ${result.line}` : ""}{result.error ? ` · ${result.error}` : ""}</p>
      {result.line && file && <button type="button" className="cp-btn" onClick={() => onLocation({ fileName: result.fileName ?? file.name, line: result.line!, column: result.column ?? 1 })}>Open source location</button>}
      {paused && <><strong>Scope</strong><pre>{JSON.stringify(result.scope, null, 2)}</pre></>}
      {paused && Object.keys(result.watches ?? {}).length > 0 && <><strong>Watches</strong><pre>{JSON.stringify(result.watches, null, 2)}</pre></>}
      <strong>Console</strong><pre>{result.output?.join("\n")}</pre></>}
  </section>;
}
