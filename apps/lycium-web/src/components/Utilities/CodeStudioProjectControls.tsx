"use client";
import React from "react";
import { AlignLeft, Bug, Command, History, Monitor, MoreHorizontal, PanelLeft, Play, Plus, Settings, Share2, Smartphone, Tablet } from "lucide-react";
import { makeProject } from "./codePlaygroundHelpers";
import { saveSandboxProjects } from "./codePlaygroundStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { PRESETS } from "./codePlaygroundHelpers";
import { downloadFile, downloadArchive } from "./codeStudioDownloads";
import { createCodeStudioArtifact } from "./codeStudioArtifact";
import { buildPlaygroundExport } from "./playgroundExport";
import { browserPathForRoute } from "../../utils/courseRouting";
import { importPlayground } from "./playgroundImport";

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;
interface Props {
  playgroundMode: boolean; setPlaygroundMode: Setter<boolean>;
  setShowStartScreen: Setter<boolean>; playgroundImportRef: React.RefObject<HTMLInputElement | null>;
  openProjectCopy: (project: SandboxProject) => void; setLectureDemoStatus: Setter<string>;
  openWorkbenchPanel: (type: string) => void; activeProject: SandboxProject;
  projects: SandboxProject[]; setProjects: Setter<SandboxProject[]>; setActiveProjectId: Setter<string>; setActiveFileId: Setter<string>;
  setShowProjectMenu: Setter<boolean>; showProjectMenu: boolean; viewport: string; setViewport: Setter<any>;
  publishDemoRef: React.RefObject<(() => Promise<unknown>) | null>;
  showCapabilities: boolean; setShowCapabilities: Setter<boolean>; requestFormat: () => void; formatStatus: string;
  activeFile: SandboxProject["files"][number]; setQuickOpenMode: Setter<any>; setQuickOpenQuery: Setter<string>;
  setQuickOpenIndex: Setter<number>; setQuickOpen: Setter<boolean>; saveNow: () => Promise<unknown>;
  setShared: Setter<boolean>; shared: boolean; triggerRun: () => void;
  loadProjectTemplate: (key: string) => void; embedView: "split" | "editor" | "results"; setEmbedView: Setter<any>;
  embedReadOnly: boolean; setEmbedReadOnly: Setter<boolean>; embedSaveWork: boolean; setEmbedSaveWork: Setter<boolean>;
  setShowCompiledSource: Setter<boolean>; saveAsTemplate: () => void; updateProject: (fn: (p: SandboxProject) => SandboxProject) => void;
  autoSave: boolean; setAutoSave: Setter<boolean>; formatOnSave: boolean; setFormatOnSave: Setter<boolean>;
  autoRun: boolean; setAutoRun: Setter<boolean>; debounceMs: number; setDebounceMs: Setter<number>;
  files: SandboxProject["files"]; setShowHistory: Setter<boolean>; showHistory: boolean;
  snapshots: import("./codePlaygroundStorage").SandboxSnapshot[];
  saveSnapshot: () => Promise<unknown>; setSaveState: Setter<any>; deletedProjects: SandboxProject[]; setDeletedProjects: Setter<SandboxProject[]>;
  setRunProject: Setter<SandboxProject | null>; setPreviewStopped: (value: boolean) => void; setRunKey: Setter<number>;
  setCompareSnapshotId: Setter<string | null>; compareSnapshotId: string | null;
  restoreSnapshot: (snapshot: import("./codePlaygroundStorage").SandboxSnapshot) => void;
  comparisonSnapshot: import("./codePlaygroundStorage").SandboxSnapshot | undefined;
  snapshotDiff: { name: string; kind: string }[];
}
export function CodeStudioProjectControls(props: Props) {
  const { playgroundMode, setPlaygroundMode, setShowStartScreen, playgroundImportRef, openProjectCopy, setLectureDemoStatus,
    openWorkbenchPanel, activeProject, projects, setProjects, setActiveProjectId, setActiveFileId, setShowProjectMenu,
    showProjectMenu, viewport, setViewport, publishDemoRef, showCapabilities, setShowCapabilities, requestFormat,
    formatStatus, activeFile, setQuickOpenMode, setQuickOpenQuery, setQuickOpenIndex, setQuickOpen, saveNow,
    setShared, shared, triggerRun, loadProjectTemplate, embedView, setEmbedView, embedReadOnly, setEmbedReadOnly,
    embedSaveWork, setEmbedSaveWork, setShowCompiledSource, saveAsTemplate, updateProject, autoSave, setAutoSave,
    formatOnSave, setFormatOnSave, autoRun, setAutoRun, debounceMs, setDebounceMs, files, setShowHistory, showHistory,
    snapshots, saveSnapshot, setSaveState, deletedProjects, setDeletedProjects, setRunProject, setPreviewStopped,
    setRunKey, setCompareSnapshotId, compareSnapshotId, restoreSnapshot, comparisonSnapshot, snapshotDiff } = props;
  return <>
      <div className={`cp-toolbar ${playgroundMode ? "cp-playground-toolbar" : ""}`}>
        <div className="cp-toolbar-group">
          <div className="cp-segmented" role="group" aria-label="Workspace mode">
            <button type="button" className={playgroundMode ? "is-active" : ""} aria-pressed={playgroundMode} onClick={() => setPlaygroundMode(true)}>Simple</button>
            <button type="button" className={!playgroundMode ? "is-active" : ""} aria-pressed={!playgroundMode} onClick={() => setPlaygroundMode(false)}>Advanced</button>
          </div>
          <button type="button" className="cp-btn" onClick={() => setShowStartScreen(true)}>Templates</button>
          <button type="button" className="cp-btn" onClick={() => playgroundImportRef.current?.click()}>Import</button>
          <input ref={playgroundImportRef} hidden type="file" accept=".html,.htm,.zip" onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
            if (file) void importPlayground(file).then(openProjectCopy).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Import failed."));
          }} />
          {!playgroundMode && <button type="button" onClick={() => openWorkbenchPanel("explorer")} className="cp-icon-btn" title="Open Explorer" aria-label="Open Explorer">
            <PanelLeft size={15} />
          </button>}
          <select value={activeProject.id} onChange={(e) => { setActiveProjectId(e.target.value); const np = projects.find((p) => p.id === e.target.value); if (np?.files[0]) setActiveFileId(np.files[0].id); }} className="cp-select" aria-label="Select project">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={() => { const name = window.prompt("New project name:", `Project ${projects.length + 1}`); if (!name?.trim()) return; const proj = makeProject(name.trim(), "blank"); setProjects((p) => [...p, proj]); setActiveProjectId(proj.id); setActiveFileId(proj.files[0].id); }} className="cp-icon-btn" title="New Project" aria-label="New Project">
            <Plus size={15} />
          </button>
          <button type="button" onClick={() => setShowProjectMenu((m) => !m)} className={`cp-icon-btn ${showProjectMenu ? "is-active" : ""}`} title="Project Options" aria-label="Project Options">
            <MoreHorizontal size={15} />
          </button>
        </div>

        <div className="cp-toolbar-group">
          <div className="cp-segmented" role="group" aria-label="Preview viewport">
            <button type="button" onClick={() => setViewport("100%")} className={`cp-icon-btn ${viewport === "100%" ? "is-active" : ""}`} title="Desktop"><Monitor size={14} /></button>
            <button type="button" onClick={() => setViewport("768px")} className={`cp-icon-btn ${viewport === "768px" ? "is-active" : ""}`} title="Tablet"><Tablet size={14} /></button>
            <button type="button" onClick={() => setViewport("375px")} className={`cp-icon-btn ${viewport === "375px" ? "is-active" : ""}`} title="Mobile"><Smartphone size={14} /></button>
          </div>
          <button type="button" onClick={() => openWorkbenchPanel("settings")} className="cp-icon-btn" title="Project Settings" aria-label="Project Settings">
            <Settings size={15} />
          </button>
          {!playgroundMode && <><button type="button" onClick={() => openWorkbenchPanel("problems")} className="cp-icon-btn" title="Problems" aria-label="Open Problems panel"><Bug size={15} /></button>
          <button type="button" onClick={() => { void publishDemoRef.current?.().catch((error: unknown) => setLectureDemoStatus(error instanceof Error ? error.message : "Could not create a lecture demo.")); }} className="cp-btn" title="Save project versions as a Slideshow-ready interactive code demonstration">Lecture demo</button>
          <button type="button" onClick={() => setShowCapabilities((visible) => !visible)} className={`cp-btn ${showCapabilities ? "cp-btn-active" : ""}`} title="Show the supported language, runtime, and security manifest">Runtime</button>
          <button type="button" onClick={requestFormat} className="cp-icon-btn" title={formatStatus || "Format current file (Ctrl/Cmd+Shift+F)"} aria-label="Format current file" disabled={!activeFile || activeFile.content.startsWith("data:")}>
            <AlignLeft size={15} />
          </button>
          <button type="button" onClick={() => { setQuickOpenMode("commands"); setQuickOpenQuery(""); setQuickOpenIndex(0); setQuickOpen(true); }} className="cp-icon-btn" title="Command Palette (Ctrl/Cmd+Shift+P)" aria-label="Open command palette"><Command size={15} /></button></>}
          <button type="button" className="cp-btn" onClick={() => { void saveNow(); }}>Save</button>
          {!playgroundMode && <button type="button" className="cp-btn" onClick={() => downloadArchive(activeProject.name, activeProject.files, activeProject.folders ?? [])}>Source ZIP</button>}
          <button type="button" className="cp-btn" onClick={() => {
            void import("../../runtime/codeStudioExport").then(({ studioBuildArchive, studioArchiveBase64 }) => studioBuildArchive(activeProject)
              .then(bytes => downloadFile({ id: "build", name: `${activeProject.name}.zip`, lang: "js", content: "data:application/zip;base64," + studioArchiveBase64(bytes) })))
              .catch(error => window.alert(error instanceof Error ? error.message : "Export failed."));
          }}>Export build</button>
          <button type="button" onClick={async () => { try { const enc = btoa(encodeURIComponent(JSON.stringify({ version: 1, project: activeProject }))); if (enc.length > 16000) { setLectureDemoStatus("Project is too large for a share link. Export a ZIP instead."); return; } await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#code=${enc}`); setShared(true); setTimeout(() => setShared(false), 1500); } catch { setLectureDemoStatus("Could not copy the share link."); } }} className="cp-btn" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Share2 size={13} />{shared ? "Copied!" : "Share"}
          </button>
          <button type="button" onClick={triggerRun} className="cp-btn cp-btn-primary" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Play size={13} />Run
          </button>
        </div>
      </div>

      {showProjectMenu && (
        <div className="cp-toolbar" style={{ background: "#121212", padding: "6px 12px" }}>
          <div className="cp-toolbar-group">
            <select onChange={(event) => loadProjectTemplate(event.target.value)} defaultValue="" className="cp-select">
              <option value="" disabled>Load Template...</option>
              {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <details className="cp-embed-options"><summary>Embed example</summary>
              <label>View <select value={embedView} onChange={e => setEmbedView(e.target.value as typeof embedView)}><option value="split">Editor and results</option><option value="editor">Editor only</option><option value="results">Results only</option></select></label>
              <label><input type="checkbox" checked={embedReadOnly} onChange={e => setEmbedReadOnly(e.target.checked)} /> Read-only</label>
              <label><input type="checkbox" checked={!embedReadOnly && embedSaveWork} disabled={embedReadOnly} onChange={e => setEmbedSaveWork(e.target.checked)} /> Save learner work on this device</label>
              <button type="button" className="cp-btn" onClick={() => {
                const artifact = createCodeStudioArtifact(activeProject);
                artifact.mode = embedView === "editor" ? "editable" : embedView;
                artifact.permissions.edit = !embedReadOnly;
                artifact.persistence = { saveLearnerWork: !embedReadOnly && embedSaveWork };
                const encoded = btoa(encodeURIComponent(JSON.stringify(artifact)));
                if (encoded.length > 16000) { setLectureDemoStatus("Project is too large for an embed link. Export a build instead."); return; }
                const url = new URL(browserPathForRoute("/embed/code-studio"), window.location.origin);
                url.searchParams.set("view", embedView); url.searchParams.set("readonly", embedReadOnly ? "1" : "0"); url.hash = `code=${encoded}`;
                const snippet = `<iframe src="${url.href.replace(/&/g, "&amp;")}" title="Code Studio example" loading="lazy" width="100%" height="480"></iframe>`;
                void navigator.clipboard.writeText(snippet).then(() => setLectureDemoStatus("Embed code copied. It includes your project source.")).catch(() => setLectureDemoStatus("Could not copy embed code."));
              }}>Copy embed code</button>
            </details>
            <button type="button" className="cp-btn" onClick={() => { setShowCompiledSource(true); setShowProjectMenu(false); }}>Inspect compiled source</button>
            <button type="button" className="cp-btn" onClick={saveAsTemplate}>Save as template</button>
            <button type="button" className="cp-btn" onClick={() => { const name = window.prompt("Project name:", activeProject.name); if (name?.trim()) updateProject(p => ({ ...p, name: name.trim() })); }}>Rename</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ html }) => navigator.clipboard.writeText(html)).then(() => setLectureDemoStatus("Browser-ready HTML copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled HTML</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(f => f.lang === "css").map(f => f.content).join("\n"))).then(() => setLectureDemoStatus("Compiled CSS copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled CSS</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(f => f.lang === "js").map(f => f.content).join("\n"))).then(() => setLectureDemoStatus("Compiled JavaScript copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled JS</button>
            <label className="cp-autorun"><input type="checkbox" checked={autoSave} onChange={e => setAutoSave(e.target.checked)} /> Autosave</label>
            <label className="cp-autorun"><input type="checkbox" checked={formatOnSave} onChange={e => setFormatOnSave(e.target.checked)} /> Format on manual save</label>
            <label className="cp-autorun"><input type="checkbox" checked={autoRun} onChange={e => setAutoRun(e.target.checked)} /> Auto-run</label>
            <label>Debounce (ms) <input type="number" min="100" max="5000" step="100" value={debounceMs} onChange={e => setDebounceMs(Math.max(100, Math.min(5000, Number(e.target.value) || 100)))} /></label>
            <label className="cp-autorun"><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(e) => updateProject((p) => ({ ...p, tailwind: e.target.checked }))} />Tailwind CSS</label>
            <button type="button" onClick={() => { const copy = { ...activeProject, id: crypto.randomUUID(), name: `${activeProject.name} (Copy)`, files: activeProject.files.map((f) => ({ ...f })) }; setProjects((p) => [...p, copy]); setActiveProjectId(copy.id); setShowProjectMenu(false); }} className="cp-btn">Duplicate</button>
            <button type="button" onClick={() => downloadArchive(activeProject.name, files, activeProject.folders ?? [])} className="cp-btn" disabled={!files.length}>Download Project ZIP</button>
            <button type="button" onClick={() => setShowHistory((visible) => !visible)} className="cp-btn"><History size={13} />Versions ({snapshots.length})</button>
            <button type="button" onClick={() => { void saveSnapshot().catch(() => setSaveState("error")); }} className="cp-btn">Save Snapshot</button>
            {projects.length > 1 && <button type="button" onClick={() => { if (!window.confirm(`Delete "${activeProject.name}"? You can restore it from trash.`)) return; const deletedProjectId = activeProject.id; const next = projects.filter((p) => p.id !== deletedProjectId); setSaveState("saving"); void saveSandboxProjects(next).then(() => { setDeletedProjects(old => [structuredClone(activeProject), ...old.filter(p => p.id !== deletedProjectId)].slice(0, 10)); setProjects(next); setActiveProjectId(next[0].id); setActiveFileId(next[0].files[0]?.id ?? ""); setRunProject(next[0]); setShowProjectMenu(false); setSaveState("saved"); }).catch(() => setSaveState("error")); }} className="cp-btn">Delete</button>}
          </div>
          {deletedProjects.length > 0 && <section aria-label="Deleted projects" className="cp-snapshot-list">
            <strong>Deleted projects</strong>
            {deletedProjects.map(p => <div key={p.id}><span>{p.name}</span><button type="button" onClick={() => {
              setProjects(old => [...old.filter(existing => existing.id !== p.id), structuredClone(p)]); setActiveProjectId(p.id);
              setActiveFileId(p.files[0]?.id ?? ""); setRunProject(p);
              setPreviewStopped(false); setRunKey(key => key + 1);
              setDeletedProjects(old => old.filter(item => item.id !== p.id)); setShowProjectMenu(false);
            }}>Restore project</button></div>)}
          </section>}
          <button type="button" onClick={() => setShowProjectMenu(false)} className="cp-btn">Close</button>
          {showHistory && <div className="cp-snapshot-list" aria-label="Project versions">
            {snapshots.length ? snapshots.map((snapshot) => <div key={snapshot.id}>
              <span>{new Date(snapshot.createdAt).toLocaleString()}</span>
              <button type="button" onClick={() => setCompareSnapshotId((current) => current === snapshot.id ? null : snapshot.id)}>{compareSnapshotId === snapshot.id ? "Hide diff" : "Compare"}</button>
              <button type="button" onClick={() => restoreSnapshot(snapshot)}>Restore</button>
            </div>) : <small>No saved versions yet.</small>}
            {comparisonSnapshot && <section className="cp-snapshot-diff" aria-label="Snapshot differences">
              <strong>Current project vs {new Date(comparisonSnapshot.createdAt).toLocaleString()}</strong>
              {snapshotDiff.length ? snapshotDiff.map((change) => <div key={change.name} data-kind={change.kind.toLowerCase()}><span>{change.kind}</span><code>{change.name}</code></div>) : <small>No file changes.</small>}
            </section>}
          </div>}
        </div>
      )}

  </>;
}
