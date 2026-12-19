"use client";

import { useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { NotebookKernelFrame, type NotebookKernelHandle } from "./NotebookKernelFrame";
import type { NotebookDataFile } from "./notebookModel";
import { applyPythonArtifacts, buildPythonProjectCode, PYTHON_SCIENCE_PACKAGES, PythonResultCollector, type PythonProjectResult } from "../../runtime/codeStudioPython";

const EMPTY_FILES: NotebookDataFile[] = [];
export function CodeStudioPythonPanel({ project, onChange }: { project: SandboxProject; onChange: (project: SandboxProject) => void }) {
  const kernel = useRef<NotebookKernelHandle>(null);
  const collector = useRef(new PythonResultCollector());
  const original = useRef(project);
  const entries = project.files.filter(file => file.name.endsWith(".py") && !file.content.startsWith("data:"));
  const [entry, setEntry] = useState("");
  const [testEntry, setTestEntry] = useState("*");
  const testFiles = entries.filter(file => /(?:^|\/)test[^/]*\.py$/.test(file.name));
  const [packages, setPackages] = useState<string[]>([]);
  const [status, setStatus] = useState("Starting isolated kernel");
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PythonProjectResult | null>(null);
  const [error, setError] = useState("");
  const run = async (testMode = false) => {
    setError(""); setResult(null); setRunning(true);
    try {
      const selected = testMode ? testEntry : entry || entries[0]?.name;
      if (!selected) throw new Error("Create a test*.py file containing unittest cases first.");
      const code = buildPythonProjectCode(project, selected, packages, testMode);
      original.current = structuredClone(project);
      collector.current = new PythonResultCollector();
      const output = await kernel.current!.run(crypto.randomUUID(), code, "python");
      const failure = output.find(item => item.output_type === "error");
      if (failure?.output_type === "error") throw new Error(failure.evalue);
      setResult(collector.current.result());
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Python execution failed."); }
    finally { setRunning(false); }
  };
  return <section className="cp-dock-panel cp-history-panel" aria-label="Python project runtime">
    <header><strong>Python project</strong></header>
    <p>Runs in the isolated Notebook Pyodide kernel. Runtime and selected packages download from jsDelivr.</p>
    <label>Entry file <select value={entry || entries[0]?.name || ""} onChange={event => setEntry(event.target.value)}>
      {!entries.length && <option value="">Create a .py file first</option>}
      {entries.map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
    </select></label>
    <fieldset><legend>Scientific packages</legend>{PYTHON_SCIENCE_PACKAGES.map(name => <label key={name} style={{ display: "block" }}>
      <input type="checkbox" checked={packages.includes(name)} onChange={event => setPackages(previous => event.target.checked ? [...previous, name] : previous.filter(item => item !== name))} /> {name}
    </label>)}</fieldset>
    <p role="status">{status}</p>
    <button type="button" className="cp-btn" disabled={!ready || running || !entries.length} onClick={() => { void run(); }}>Run Python</button>
    <label>Test suite <select value={testEntry} onChange={event => setTestEntry(event.target.value)}>
      <option value="*">All test files</option>{testFiles.map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
    </select></label>
    <button type="button" className="cp-btn" disabled={!ready || running || !testFiles.length || testEntry !== "*" && !testFiles.some(file => file.name === testEntry)} onClick={() => { void run(true); }}>Run unittest</button>
    <button type="button" className="cp-btn" disabled={!running} onClick={() => { kernel.current?.restart("Execution cancelled."); }}>Cancel</button>
    {error && <p role="alert">{error}</p>}
    {result && <><pre>{result.stdout}{result.stderr}{result.error}</pre>
      {result.tests && <p role="status">{result.tests.filter(test => test.passed).length} passed · {result.tests.filter(test => !test.passed && !test.skipped).length} failed · {result.tests.filter(test => test.skipped).length} skipped</p>}
      {result.tests?.map(test => <div key={test.name}>{test.skipped ? "SKIP" : test.passed ? "PASS" : "FAIL"} · {test.name} · {test.durationMs}ms{test.error && <pre>{test.error}</pre>}</div>)}
      {result.artifacts.map(artifact => <p key={artifact.path}><code>{artifact.path}</code></p>)}
      {result.artifacts.length > 0 && <button type="button" className="cp-btn" onClick={() => {
        try { onChange(applyPythonArtifacts(project, original.current, result.artifacts)); setResult(null); }
        catch (cause) { setError(cause instanceof Error ? cause.message : "Could not apply artifacts."); }
      }}>Apply generated files</button>}
    </>}
    <NotebookKernelFrame ref={kernel} notebookId={project.id} files={EMPTY_FILES} timeoutMs={120_000}
      onStatus={(state, detail) => { setStatus(detail ?? state); setReady(state === "idle" || state === "ready"); }}
      onStream={(_id, name, text) => { if (name === "stdout") collector.current.add(text); }}
      onRestart={reason => setStatus(reason)} />
  </section>;
}
