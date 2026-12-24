"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CodeStudioEditor } from "./CodeStudioEditor";
import { buildSandboxedSrcDoc, type SandboxProject } from "./codePlaygroundHelpers";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { browserPathForRoute } from "../../utils/courseRouting";
import { preparePlaygroundProject } from "./playgroundPipeline";
import { checkCodeStudioOutput, codeStudioArtifactSchema, learnerProject, learnerWorkKey, persistLearnerWork, restoreLearnerWork, type CodeStudioArtifact } from "./codeStudioArtifact";
import { MAX_PREVIEW_SESSION_MS } from "./codeStudioCapabilities";
import { CodeStudioPlayground } from "./CodeStudioPlayground";
import "./codePlayground.css";
import "./codeStudioPlayground.css";

const PythonEmbed = lazy(() => import("./CodeStudioPythonEmbed").then(module => ({ default: module.CodeStudioPythonEmbed })));
const StaticSource = lazy(() => import("./CodeStudioStaticSource").then(module => ({ default: module.CodeStudioStaticSource })));

/** Public examples use only the explicitly supplied URL fragment. No local projects are read. */
export function CodeStudioEmbed() {
  const [project, setProject] = useState<SandboxProject | null>(null);
  const [initial, setInitial] = useState<SandboxProject | null>(null);
  const [runProject, setRunProject] = useState<SandboxProject | null>(null);
  const [manual, setManual] = useState(true);
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [resourceStates, setResourceStates] = useState<Record<string, string>>({});
  const [view, setView] = useState<"split" | "editor" | "results">("split");
  const [readOnly, setReadOnly] = useState(true);
  const [allowRun, setAllowRun] = useState(true);
  const [allowHandoff, setAllowHandoff] = useState(true);
  const [staticSource, setStaticSource] = useState(false);
  const [presentation, setPresentation] = useState<"static" | "editable" | "console" | "split" | "results" | "sandbox" | "playground" | null>(null);
  const [artifact, setArtifact] = useState<CodeStudioArtifact | null>(null);
  const [checks, setChecks] = useState<ReturnType<typeof checkCodeStudioOutput> | null>(null);
  const [pythonRun, setPythonRun] = useState(0);
  const [runId, setRunId] = useState(0);
  const [tab, setTab] = useState<"html" | "css" | "js">("html");
  const [srcDoc, setSrcDoc] = useState("");
  const [error, setError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const token = useRef("");
  const projectRef = useRef<SandboxProject | null>(null);
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      setRunning(false); setSrcDoc(""); setError("Example stopped after its 30-minute session limit. Run it again to continue.");
    }, MAX_PREVIEW_SESSION_MS);
    return () => window.clearTimeout(timer);
  }, [running, runId]);
  useEffect(() => {
    token.current = crypto.randomUUID();
    try {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("view");
      if (requested === "editor" || requested === "results" || requested === "split") setView(requested);
      setReadOnly(params.get("readonly") !== "0");
      const autoRun = params.get("run") === "auto";
      setManual(!autoRun);
      setRunning(autoRun);
      if (!window.location.hash.startsWith("#code=")) throw new Error("No shared example was supplied.");
      const encoded = window.location.hash.slice(6);
      if (encoded.length > 16000) throw new Error("This example exceeds the embed size limit.");
      const decoded = JSON.parse(decodeURIComponent(atob(encoded)));
      if (decoded.version === 2) {
        const artifact = codeStudioArtifactSchema.parse(decoded);
        setArtifact(artifact);
        let imported = learnerProject(artifact);
        if (artifact.persistence?.saveLearnerWork && artifact.permissions.edit) {
          try {
            const saved = window.localStorage.getItem(learnerWorkKey(artifact));
            if (saved) imported = restoreLearnerWork(imported, JSON.parse(saved));
          } catch { /* Storage is optional; the original remains available. */ }
        }
        setPresentation(artifact.mode);
        setTab(artifact.project.files[0].lang);
        setView(artifact.mode === "results" ? "results" : artifact.mode === "static" ? "editor" : "split");
        setStaticSource(artifact.mode === "static");
        setReadOnly(artifact.mode === "static" || !artifact.permissions.edit);
        const runnable = artifact.mode !== "static" && artifact.permissions.run;
        setAllowRun(runnable); setAllowHandoff(artifact.permissions.handoff);
        setManual(!artifact.execution.autoRun || !runnable); setRunning(artifact.execution.autoRun && runnable);
        if (artifact.execution.autoRun && runnable && artifact.runtime === "pyodide") setPythonRun(1);
        projectRef.current = imported; setProject(imported); setInitial(learnerProject(artifact)); setRunProject(imported);
        return;
      }
      const data = decoded as { version?: number; project?: SandboxProject };
      const p = data.project;
      if (data.version !== 1 || !p || !Array.isArray(p.files) || !p.files.length || !Array.isArray(p.packages)
        || !p.files.every(f => typeof f.name === "string" && typeof f.content === "string" && ["html", "css", "js"].includes(f.lang))) throw new Error("Invalid shared example.");
      const imported = { ...p, id: crypto.randomUUID(), files: p.files.map(f => ({ ...f, id: crypto.randomUUID() })) };
      setTab(imported.files[0].lang);
      projectRef.current = imported; setProject(imported); setInitial(structuredClone(imported)); setRunProject(imported);
    } catch (e) { setError(e instanceof Error ? e.message : "Invalid shared example."); }
  }, []);
  useEffect(() => { persistLearnerWork(artifact, project); }, [project, artifact]);
  const commitProject = (next: SandboxProject | null) => {
    projectRef.current = next;
    persistLearnerWork(artifact, next);
    setProject(next);
  };
  const updateProject = (updater: (project: SandboxProject) => SandboxProject) => {
    const current = projectRef.current;
    if (!current || readOnly) return;
    commitProject(updater(current));
  };
  useEffect(() => {
    if (!runProject || !running || artifact?.runtime === "pyodide") return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void preparePlaygroundProject(runProject).then(compileSandboxProject).then(compiled => {
        if (cancelled) return;
        const result = buildSandboxedSrcDoc(compiled, token.current);
        setResourceStates({});
        setSrcDoc(result.srcDoc); setError("");
      }).catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Build failed."); });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [runProject, running, artifact]);
  useEffect(() => { if (!manual) setRunProject(project); }, [project, manual]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.source !== "lycium-playground" || event.data.token !== token.current) return;
      if (event.data.type === "resource-status") {
        if (typeof event.data.id === "string" && ["loaded", "failed"].includes(event.data.state)) setResourceStates(old => ({ ...old, [event.data.id]: event.data.state }));
        return;
      }
      if (typeof event.data.text === "string") setLogs(old => [...old.slice(-99), String(event.data.text).slice(0, 4000)]);
      if (event.data.level === "error") setError(String(event.data.text ?? "Runtime error").slice(0, 1000));
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const file = project?.files.find(f => f.id === selectedFileId && !f.content.startsWith("data:"))
    ?? project?.files.find(f => f.lang === tab && !f.content.startsWith("data:"));
  const control = (name: "run" | "stop" | "reset" | "copySource" | "copyOutput" | "downloadSource" | "handoff") => artifact?.controls?.[name] !== false;
  const downloadSource = () => {
    if (!file) return;
    const url = URL.createObjectURL(new Blob([file.content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = file.name; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const handoff = () => {
    if (!project) return;
    const encoded = btoa(encodeURIComponent(JSON.stringify({ version: 1, project })));
    if (encoded.length > 16000) { setError("Example is too large for a handoff link."); return; }
    window.open(browserPathForRoute("/utilities/code-playground") + "?workspace=ide#code=" + encoded, "_blank", "noopener,noreferrer");
  };
  return <main className="cs-embed" aria-label="Code Studio example">
    {project && <div className="cs-embed-actions" aria-label="Example controls">
      {allowRun && control("run") && <button type="button" onClick={() => { setLogs([]); setChecks(null); setError(""); setRunProject(structuredClone(project)); setPythonRun(n => n + 1); setRunId(n => n + 1); setRunning(true); }}>Run</button>}
      {allowRun && control("stop") && <button type="button" onClick={() => { setRunning(false); setSrcDoc(""); }}>Stop</button>}
      {!readOnly && control("reset") && <button type="button" onClick={() => { if (initial) { commitProject(structuredClone(initial)); setRunProject(null); setRunning(false); setSrcDoc(""); setLogs([]); setChecks(null); } }}>Reset</button>}
      {allowRun && artifact && (artifact.expectedOutput || artifact.tests?.length) ? <button type="button" disabled={!running || (artifact.runtime !== "pyodide" && !srcDoc)} onClick={() => setChecks(checkCodeStudioOutput(artifact, logs))}>Check output</button> : null}
      {control("copySource") && <button type="button" onClick={() => { if (file) void navigator.clipboard.writeText(file.content).catch(() => setError("Clipboard unavailable.")); }}>Copy source</button>}
      {control("downloadSource") && <button type="button" disabled={!file} onClick={downloadSource}>Download source</button>}
      {allowRun && control("copyOutput") && <button type="button" onClick={() => { void navigator.clipboard.writeText(logs.join("\n")).catch(() => setError("Clipboard unavailable.")); }}>Copy output</button>}
      {allowHandoff && control("handoff") && <button type="button" onClick={handoff}>Open in Code Studio</button>}
    </div>}
    {presentation === "playground" && project ? <CodeStudioPlayground project={project} locked={readOnly}
      update={update => updateProject(update)} resourceStates={resourceStates}
      onAddFile={lang => updateProject(p => ({ ...p, files: [...p.files, { id: crypto.randomUUID(), name: lang === "html" ? "index.html" : lang === "css" ? "styles.css" : "script.js", lang, content: "" }] }))}
      fullscreen={() => { void document.documentElement.requestFullscreen?.(); }} error={error} onDismissError={() => setError("")}
      preview={running && srcDoc ? <iframe key={runId} ref={frame} title="Example result" sandbox="allow-scripts" srcDoc={srcDoc} /> : <p>Run to preview</p>}
      consolePanel={<pre className="cs-embed-console" aria-label="Console output">{logs.join("\n")}</pre>}
      renderEditor={(file, id) => <CodeStudioEditor key={id} fileId={id} name={file.name} value={file.content} readOnly={readOnly}
        fontSize={13} wordWrap editorTheme="dark" formatRequest={0}
        onChange={content => updateProject(p => ({ ...p, files: p.files.map(f => f.id === file.id ? { ...f, content } : f) }))}
        onCursor={() => undefined} onRun={() => { if (allowRun) { setRunProject(structuredClone(project)); setRunId(n => n + 1); setRunning(true); } }}
        onFormatRequest={() => undefined} onFormatStatus={() => undefined} onDiagnostics={() => undefined} onOpenFile={() => false}
        onOpenSymbol={() => undefined} onLanguageQuery={async () => ({})} onLanguageAction={() => undefined} />} /> :
    view !== "results" && project && <section className="cs-embed-editor">
      <nav aria-label="Example files">{project.files.filter(f => !f.content.startsWith("data:")).map(f => <button key={f.id} type="button" aria-pressed={file?.id === f.id} onClick={() => { setSelectedFileId(f.id); setTab(f.lang); }}>{f.name}</button>)}</nav>
      {file && staticSource ? <Suspense fallback={<pre>{file.content}</pre>}><StaticSource name={file.name} source={file.content} /></Suspense> : file ? <CodeStudioEditor key={file.id} fileId={`embed:${project.id}:${file.id}`} name={file.name} value={file.content} readOnly={readOnly}
        fontSize={13} wordWrap editorTheme="dark" formatRequest={0}
        onChange={content => updateProject(p => ({ ...p, files: p.files.map(f => f.id === file.id ? { ...f, content } : f) }))}
        onCursor={() => undefined} onRun={() => undefined} onFormatRequest={() => undefined} onFormatStatus={() => undefined}
        onDiagnostics={() => undefined} onOpenFile={() => false} onOpenSymbol={() => undefined}
        onLanguageQuery={async () => ({})} onLanguageAction={() => undefined} /> : <p>No source for this tab.</p>}
    </section>}
    {error && <div role="alert" className="cs-playground-error">{error}</div>}
    {presentation !== "playground" && view !== "editor" && running && srcDoc && <iframe key={runId} ref={frame} title="Example result" sandbox="allow-scripts" srcDoc={srcDoc} style={presentation === "console" ? { display: "none" } : undefined} />}
    {running && artifact?.runtime === "pyodide" && runProject && <Suspense fallback={<p role="status">Loading Python runner</p>}>
      <PythonEmbed source={runProject.files[0].content} runId={pythonRun || 1} onOutput={(text, failed) => {
        setLogs(old => [...old.slice(-99), text.slice(0, 4000)]); if (failed) setError(text.slice(0, 1000));
      }} />
    </Suspense>}
    {logs.length > 0 && <pre className="cs-embed-console" aria-label="Console output">{logs.join("\n")}</pre>}
    {checks && <ul role="status" aria-label="Output checks" className="cs-embed-console">{checks.map((check, index) => <li key={index}>{check.passed ? "Passed" : "Not matched"}: {check.description}</li>)}</ul>}
  </main>;
}
