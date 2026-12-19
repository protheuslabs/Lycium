"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Code2 } from "lucide-react";
import { getArtifact } from "../../runtime/artifactHandoff";
import { compareDemoStageFiles, parseCodeStudioLectureDemo, parseDemoEdits, restrictLecturePreview, type CodeStudioLectureDemo } from "../../runtime/codeStudioLectureDemo";
import { MAX_PREVIEW_RUNTIME_MS, MAX_PREVIEW_SOURCE_BYTES } from "../Utilities/codeStudioCapabilities";
import { buildSandboxedSrcDoc, inferLang, type SandboxProject } from "../Utilities/codePlaygroundHelpers";

type Props = { artifactId: string; title: string; stageCount: number; stageIndex: number; passivePresentation: boolean; allowInteraction: boolean; allowPreviewExecution: boolean; authorWorkspace?: boolean };

export function CodeStudioDemoSlide({ artifactId, title, stageCount, stageIndex, passivePresentation, allowInteraction, allowPreviewExecution, authorWorkspace = false }: Props) {
  const [demo, setDemo] = useState<CodeStudioLectureDemo | null>(null);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [step, setStep] = useState(stageIndex);
  const [selectedFile, setSelectedFile] = useState("");
  const [showChanges, setShowChanges] = useState(false);
  const [preview, setPreview] = useState("");
  const [previewExpired, setPreviewExpired] = useState(false);
  const [authorPreview, setAuthorPreview] = useState(false);
  const [previewRevision, setPreviewRevision] = useState(0);
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [applied, setApplied] = useState<Record<string, Record<string, string>>>({});
  const [saveMessage, setSaveMessage] = useState("");
  const storageKey = "lycium-code-demo-work:v1:" + artifactId;
  // Authored stages execute in an opaque-origin sandbox in playback as well.
  // The parent owns playback and prevents learner input reaching the frame.
  const canExecute = allowPreviewExecution || passivePresentation || authorPreview;
  const canControlSteps = !passivePresentation && (allowInteraction || authorWorkspace);

  useEffect(() => {
    let live = true;
    void getArtifact<unknown>(artifactId, "code-studio-demo").then((envelope) => {
      if (!envelope?.payload) throw new Error("This Code Studio demo is unavailable in this browser. Import the artifact on this device first.");
      const parsed = parseCodeStudioLectureDemo(envelope.payload);
      if (parsed.stages.length !== stageCount) throw new Error("This Slideshow points to a different version of the Code Studio demo.");
      if (live) { setDemo(parsed); setError(""); }
    }).catch((reason: unknown) => { if (live) setError(reason instanceof Error ? reason.message : "Could not load the Code Studio demo."); });
    return () => { live = false; };
  }, [artifactId, stageCount]);

  useEffect(() => { setStep(Math.max(0, Math.min(stageCount - 1, stageIndex))); }, [stageCount, stageIndex]);
  const activeStage = demo?.stages[step];
  const sourceFile = useMemo(() => activeStage?.files.find((file) => file.name === selectedFile) ?? activeStage?.files.find((file) => file.name === demo?.entryFile) ?? activeStage?.files[0], [activeStage, demo?.entryFile, selectedFile]);
  const changes = useMemo(() => step > 0 && demo && activeStage ? compareDemoStageFiles(demo.stages[step - 1]?.files ?? [], activeStage.files) : [], [demo, activeStage, step]);
  const draftText = sourceFile && activeStage ? drafts[activeStage.id]?.[sourceFile.name] ?? sourceFile.content : "";
  const resetStep = (id: string) => {
    setDrafts(old => ({ ...old, [id]: {} }));
    setApplied(old => ({ ...old, [id]: {} }));
    setPreviewRevision(value => value + 1);
  };
  const saveWork = () => {
    if (!demo) return;
    try {
      const merged = { ...applied };
      for (const [id, files] of Object.entries(drafts)) merged[id] = { ...merged[id], ...files };
      const work = parseDemoEdits(merged, demo);
      localStorage.setItem(storageKey, JSON.stringify(work));
      setSaveMessage("Work saved in this browser.");
    } catch { setSaveMessage("Could not save work in this browser."); }
  };
  const restoreWork = () => {
    if (!demo) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) { setSaveMessage("No saved work in this browser."); return; }
      const work = parseDemoEdits(JSON.parse(saved), demo);
      setDrafts(work); setApplied(work); setPreviewRevision(value => value + 1);
      setSaveMessage("Saved work restored.");
    } catch { setSaveMessage("Could not restore saved work."); }
  };

  useEffect(() => {
    if (!canExecute) { setPreview(""); setPreviewExpired(false); return; }
    if (!demo || !activeStage) return;
    let cancelled = false;
    let createdBlobUrls: string[] = [];
    setPreviewError("");
    setPreviewExpired(false);
    setPreview("");
    void (async () => {
      try {
        const project: SandboxProject = {
          id: artifactId,
          name: demo.projectName,
          entryFile: demo.entryFile,
          packages: activeStage.packages ?? [],
          browserPackageLock: activeStage.packageLock,
          files: [...activeStage.files, ...(activeStage.assets ?? [])].map((file, index) => ({ id: `${step}-${index}`, name: file.name, lang: inferLang(file.name), content: !passivePresentation ? applied[activeStage.id]?.[file.name] ?? file.content : file.content })),
        };
        const sourceBytes = project.files.reduce((total, file) => total + new Blob([file.content]).size, 0);
        if (sourceBytes > MAX_PREVIEW_SOURCE_BYTES) throw new Error("This demonstration exceeds the 2 MiB preview source limit.");
        const { compileSandboxProject } = await import("../Utilities/codePlaygroundCompiler");
        const compiled = await compileSandboxProject(project);
        const generated = buildSandboxedSrcDoc(compiled, crypto.randomUUID());
        createdBlobUrls = generated.blobUrls;
        if (cancelled) { generated.blobUrls.forEach((url) => URL.revokeObjectURL(url)); return; }
        setPreview(passivePresentation ? restrictLecturePreview(generated.srcDoc) : generated.srcDoc);
      } catch (reason) {
        if (!cancelled) setPreviewError(reason instanceof Error ? reason.message : "Could not build the demonstration preview.");
      }
    })();
    return () => { cancelled = true; createdBlobUrls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [activeStage, artifactId, demo, step, passivePresentation, canExecute, previewRevision, applied]);

  useEffect(() => {
    if (!canExecute || !preview || previewExpired) return;
    const timeout = window.setTimeout(() => { setPreviewExpired(true); setPreview("about:blank"); }, MAX_PREVIEW_RUNTIME_MS);
    return () => window.clearTimeout(timeout);
  }, [canExecute, preview, previewExpired]);

  if (error) return <section className="code-demo-error" role="status"><Code2 size={20}/><strong>{title}</strong><p>{error}</p></section>;
  if (!demo || !activeStage || !sourceFile) return <section className="code-demo-loading" aria-label="Loading code demonstration">Loading code demo…</section>;
  const stageSource = (!passivePresentation ? applied[activeStage.id]?.[sourceFile.name] : undefined)
    ?? activeStage.files.find((file) => file.name === sourceFile.name)?.content ?? "";
  return <section className={`code-demo-slide ${passivePresentation ? "is-passive" : ""}`} aria-label={`Code Studio demonstration: ${title}`}>
    <header className="code-demo-header">
      <div><Code2 size={16}/><strong>{title}</strong><span>{activeStage.title}</span></div>
      {canControlSteps && <nav aria-label="Code demo steps" onPointerDown={event => event.stopPropagation()}>
        <button type="button" aria-label="Previous code step" disabled={step <= 0} onClick={() => setStep((value) => Math.max(0, value - 1))}><ChevronLeft size={16}/></button>
        <span>{step + 1} / {demo.stages.length}</span>
        <button type="button" aria-label="Next code step" disabled={step >= demo.stages.length - 1} onClick={() => setStep((value) => Math.min(demo.stages.length - 1, value + 1))}><ChevronRight size={16}/></button>
      </nav>}
    </header>
    <div className="code-demo-content">
      <div className="code-demo-source" onPointerDown={event => { if ((event.target as Element).closest("button, select, details")) event.stopPropagation(); }}>
        {!passivePresentation && <a onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} href={`${(process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "")}/utilities/code-playground?demo=${encodeURIComponent(artifactId)}&step=${step}`} target="_blank" rel="noopener noreferrer">Open authored step in Code Studio</a>}
        {canControlSteps && <select aria-label="Demo source file" value={sourceFile.name} onChange={(event) => setSelectedFile(event.target.value)}>{activeStage.files.map((file) => <option key={file.name} value={file.name}>{file.name}</option>)}</select>}
        <div className="code-demo-source-title">{sourceFile.name}</div>
        {step > 0 && <button type="button" aria-expanded={showChanges} onClick={() => setShowChanges(value => !value)}>Changes from previous step ({changes.length})</button>}
        {showChanges && step > 0 && <div aria-label="Source changes">{changes.length ? changes.map(change => <details key={change.name}>
          <summary>{change.name} · {change.kind}</summary>
          <strong>Before</strong><pre><code>{change.before || "(empty)"}</code></pre>
          <strong>After</strong><pre><code>{change.after || "(empty)"}</code></pre>
        </details>) : <p>No source changes.</p>}</div>}
        {canControlSteps && <div className="code-demo-experiment" onPointerDown={event => event.stopPropagation()}>
          <button type="button" aria-pressed={editing} onClick={() => setEditing(value => !value)}>{editing ? "View original source" : "Experiment with source"}</button>
          {editing && <><button type="button" onClick={() => { setApplied(old => ({ ...old, [activeStage.id]: { ...drafts[activeStage.id] } })); setAuthorPreview(true); setPreviewRevision(value => value + 1); }}>Run changes</button>
            <button type="button" onClick={() => resetStep(activeStage.id)}>Reset step</button>
            <button type="button" onClick={saveWork}>Save work locally</button>
            <button type="button" onClick={restoreWork}>Restore saved work</button>
            {saveMessage && <span role="status">{saveMessage}</span>}</>}
        </div>}
        {canControlSteps && editing ? <textarea aria-label="Experiment source" spellCheck={false} value={draftText} onPointerDown={event => event.stopPropagation()} onChange={event => { const value = event.target.value; if (value.length <= MAX_PREVIEW_SOURCE_BYTES) setDrafts(old => ({ ...old, [activeStage.id]: { ...old[activeStage.id], [sourceFile.name]: value } })); }} /> : <pre><code>{stageSource}</code></pre>}
      </div>
      <div className="code-demo-preview" onPointerDown={event => event.stopPropagation()}>
        {!canExecute && <button type="button" onClick={() => setAuthorPreview(true)}>Run demo preview</button>}
        {previewError ? <div role="status">Preview build failed: {previewError}
          {!passivePresentation && <button type="button" onClick={() => setPreviewRevision(value => value + 1)}>Retry preview</button>}
        </div> : <iframe title={`Preview of ${title}, ${activeStage.title}`} sandbox={canExecute ? "allow-scripts" : ""} srcDoc={preview || "about:blank"} tabIndex={passivePresentation ? -1 : undefined} style={passivePresentation ? { pointerEvents: "none" } : undefined} />}
        {previewExpired && <div role="status">Preview stopped after two minutes. {!passivePresentation && <button type="button" onClick={() => setPreviewRevision(value => value + 1)}>Restart preview</button>}</div>}
      </div>
    </div>
  </section>;
}
