"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2, Monitor, MoreHorizontal, PanelLeft, Play, Plus, RefreshCw, Settings, Share2, Smartphone, Tablet } from "lucide-react";
import "./codePlayground.css";
import {
  buildSandboxedSrcDoc,
  highlightCode,
  inferLang,
  makeProject,
  PRESETS,
  type ConsoleEntry,
  type SandboxProject,
} from "./codePlaygroundHelpers";

const PROJECTS_KEY = "lycium_code_sandbox_projects_v1";

function LangBadge({ lang }: { lang: "html" | "css" | "js" }) {
  const color = lang === "html" ? "#e34c26" : lang === "css" ? "#3b82f6" : "#eab308";
  const label = lang === "html" ? "<>" : lang === "css" ? "#" : "JS";
  return <span style={{ color, fontWeight: 700, fontSize: "10px", width: "16px", textAlign: "center" }}>{label}</span>;
}

export function CodePlaygroundUtility() {
  const [projects, setProjects] = useState<SandboxProject[]>(() => [makeProject("My Sandbox", "counter")]);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0].id);
  const [activeFileId, setActiveFileId] = useState("html");
  const [openFileIds, setOpenFileIds] = useState<string[]>(["html"]);
  const [pendingShared, setPendingShared] = useState<SandboxProject | null>(null);
  const [showExplorer, setShowExplorer] = useState(true);
  const [showProjectMenu, setShowProjectMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPackages, setShowPackages] = useState(true);
  const [mobilePane, setMobilePane] = useState<"editor" | "preview">("editor");
  const [autoRun, setAutoRun] = useState(true);
  const [clearOnRun, setClearOnRun] = useState(true);
  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState(13);
  const [viewport, setViewport] = useState<"100%" | "768px" | "375px">("100%");
  const [previewDark, setPreviewDark] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [logFilter, setLogFilter] = useState<"all" | "error" | "log">("all");
  const [replInput, setReplInput] = useState("");
  const [replHistory, setReplHistory] = useState<string[]>([]);
  const [replIdx, setReplIdx] = useState(-1);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [consoleHeight, setConsoleHeight] = useState(140);
  const [draggingConsole, setDraggingConsole] = useState(false);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [shared, setShared] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [creatingFile, setCreatingFile] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [addingPkg, setAddingPkg] = useState(false);
  const [newPkgName, setNewPkgName] = useState("");
  const [editorPct, setEditorPct] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [sessionToken] = useState(() => crypto.randomUUID());
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PROJECTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setProjects(parsed);
          setActiveProjectId(parsed[0].id);
          setActiveFileId(parsed[0].files[0]?.id ?? "html");
        }
      }
      const hash = window.location.hash;
      if (hash.startsWith("#code=")) {
        const decoded = JSON.parse(decodeURIComponent(atob(hash.slice(6))));
        if (Array.isArray(decoded) && decoded.length > 0) {
          setPendingShared({ id: crypto.randomUUID(), name: "Shared Sandbox", files: decoded, packages: [] });
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (e.data && e.data.source === "lycium-playground" && e.data.token === sessionToken) {
        const time = new Date().toLocaleTimeString([], { hour12: false });
        setLogs((prev) => [...prev.slice(-49), { level: e.data.level, text: e.data.text, line: e.data.line, time }]);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [sessionToken]);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const files = activeProject.files;
  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

  const updateProject = (updater: (p: SandboxProject) => SandboxProject) => {
    setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? updater(p) : p)));
  };

  useEffect(() => {
    if (!autoRun || pendingShared) return;
    const t = setTimeout(() => setRunKey((k) => k + 1), 400);
    return () => clearTimeout(t);
  }, [activeProject, autoRun, pendingShared]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect) return;
      const explorerW = showExplorer ? 190 : 0;
      const available = rect.width - explorerW;
      if (available <= 0) return;
      const pct = ((e.clientX - rect.left - explorerW) / available) * 100;
      setEditorPct(Math.min(75, Math.max(25, pct)));
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging, showExplorer]);

  useEffect(() => {
    if (!draggingConsole) return;
    const onMove = (e: MouseEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect) return;
      const h = rect.bottom - e.clientY;
      setConsoleHeight(Math.min(360, Math.max(64, h)));
    };
    const onUp = () => setDraggingConsole(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [draggingConsole]);

  const { srcDoc, blobUrls } = useMemo(() => buildSandboxedSrcDoc(activeProject, sessionToken), [activeProject, sessionToken]);

  useEffect(() => {
    return () => {
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [blobUrls]);

  const openFile = (id: string) => {
    setOpenFileIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveFileId(id);
  };

  const closeTab = (id: string) => {
    const next = openFileIds.filter((x) => x !== id);
    setOpenFileIds(next);
    if (activeFileId === id && next.length > 0) {
      setActiveFileId(next[next.length - 1]);
    }
  };
  const triggerRun = () => {
    if (clearOnRun) setLogs([]);
    setRunKey((k) => k + 1);
  };

  const commitNewFile = () => {
    const trimmed = newFileName.trim();
    if (trimmed) {
      const name = trimmed.includes(".") ? trimmed : `${trimmed}.js`;
      const id = `${Date.now()}-${name}`;
      const parts = name.split("/");
      const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : null;
      updateProject((proj) => ({
        ...proj,
        folders: folder && !(proj.folders ?? []).includes(folder) ? [...(proj.folders ?? []), folder] : proj.folders,
        files: [...proj.files, { id, name, lang: inferLang(name), content: "" }],
      }));
      setActiveFileId(id);
    }
    setCreatingFile(false);
    setNewFileName("");
  };

  const commitNewFolder = () => {
    const folder = newFolderName.trim().replace(/^\/+|\/+$/g, "");
    if (folder && !(activeProject.folders ?? []).includes(folder)) {
      updateProject((proj) => ({ ...proj, folders: [...(proj.folders ?? []), folder] }));
    }
    setCreatingFolder(false);
    setNewFolderName("");
  };

  const removeFile = (id: string) => {
    if (files.length <= 1) return;
    const target = files.find((f) => f.id === id);
    if (target && !window.confirm(`Delete "${target.name}"?`)) return;
    const next = files.filter((f) => f.id !== id);
    updateProject((proj) => ({ ...proj, files: next }));
    if (activeFileId === id) setActiveFileId(next[0].id);
  };

  const commitNewPkg = () => {
    const pkg = newPkgName.trim();
    if (pkg && !activeProject.packages.includes(pkg)) {
      updateProject((proj) => ({ ...proj, packages: [...proj.packages, pkg] }));
    }
    setAddingPkg(false);
    setNewPkgName("");
  };

  const lineCount = activeFile.content.split("\n").length;
  const visibleLogs = logs.filter((l) => logFilter === "all" || l.level === logFilter);
  const errorCount = logs.filter((l) => l.level === "error").length;

  return (
    <div className="cp-ide">
      {pendingShared && (
        <div className="cp-toolbar" style={{ background: "#1e293b", borderBottom: "1px solid #3b82f6" }}>
          <span style={{ fontSize: "12px" }}>Shared project detected ({pendingShared.files.length} files). Review before running untrusted code.</span>
          <div className="cp-toolbar-group">
            <button type="button" onClick={() => { setProjects((prev) => [...prev, pendingShared]); setActiveProjectId(pendingShared.id); setActiveFileId(pendingShared.files[0]?.id ?? "html"); setPendingShared(null); }} className="cp-btn cp-btn-primary">
              Save &amp; Run
            </button>
            <button type="button" onClick={() => setPendingShared(null)} className="cp-btn">Dismiss</button>
          </div>
        </div>
      )}

      <div className="cp-toolbar">
        <div className="cp-toolbar-group">
          <button type="button" onClick={() => setShowExplorer((s) => !s)} className={`cp-icon-btn ${showExplorer ? "is-active" : ""}`} title="Toggle Explorer" aria-label="Toggle Explorer">
            <PanelLeft size={15} />
          </button>
          <select value={activeProject.id} onChange={(e) => { setActiveProjectId(e.target.value); const np = projects.find((p) => p.id === e.target.value); if (np?.files[0]) setActiveFileId(np.files[0].id); }} className="cp-select" aria-label="Select project">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={() => { const name = window.prompt("New project name:", `Project ${projects.length + 1}`); if (!name?.trim()) return; const proj = makeProject(name.trim(), "counter"); setProjects((p) => [...p, proj]); setActiveProjectId(proj.id); setActiveFileId(proj.files[0].id); }} className="cp-icon-btn" title="New Project" aria-label="New Project">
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
          <button type="button" onClick={() => setShowSettings((s) => !s)} className={`cp-icon-btn ${showSettings ? "is-active" : ""}`} title="Editor Settings" aria-label="Editor Settings">
            <Settings size={15} />
          </button>
          <button type="button" onClick={async () => { const enc = btoa(encodeURIComponent(JSON.stringify(files))); await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#code=${enc}`); setShared(true); setTimeout(() => setShared(false), 1500); }} className="cp-btn" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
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
            <select onChange={(e) => { const p = PRESETS[e.target.value]; if (!p) return; updateProject((proj) => ({ ...proj, packages: p.packages ?? [], files: [{ id: "html", name: "index.html", lang: "html", content: p.html }, { id: "css", name: "styles.css", lang: "css", content: p.css }, { id: "js", name: "script.js", lang: "js", content: p.js }] })); setActiveFileId("html"); setShowProjectMenu(false); }} defaultValue="" className="cp-select">
              <option value="" disabled>Load Template...</option>
              {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <label className="cp-autorun"><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(e) => updateProject((p) => ({ ...p, tailwind: e.target.checked }))} />Tailwind CSS</label>
            <button type="button" onClick={() => { const copy = { ...activeProject, id: crypto.randomUUID(), name: `${activeProject.name} (Copy)`, files: activeProject.files.map((f) => ({ ...f })) }; setProjects((p) => [...p, copy]); setActiveProjectId(copy.id); setShowProjectMenu(false); }} className="cp-btn">Duplicate</button>
            {projects.length > 1 && <button type="button" onClick={() => { if (!window.confirm(`Delete "${activeProject.name}"?`)) return; const next = projects.filter((p) => p.id !== activeProject.id); setProjects(next); setActiveProjectId(next[0].id); setShowProjectMenu(false); }} className="cp-btn">Delete</button>}
          </div>
          <button type="button" onClick={() => setShowProjectMenu(false)} className="cp-btn">Close</button>
        </div>
      )}

      {showSettings && (
        <div className="cp-toolbar" style={{ background: "#121212", padding: "6px 12px" }}>
          <div className="cp-toolbar-group">
            <label className="cp-autorun"><input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} />Auto-run</label>
            <label className="cp-autorun"><input type="checkbox" checked={wordWrap} onChange={(e) => setWordWrap(e.target.checked)} />Word Wrap</label>
            <label className="cp-autorun">Font:<select value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="cp-select">{[12, 13, 14, 16].map((sz) => <option key={sz} value={sz}>{sz}px</option>)}</select></label>
          </div>
          <button type="button" onClick={() => setShowSettings(false)} className="cp-btn">Close</button>
        </div>
      )}

      <div className="cp-mobile-tabs">
        <button type="button" onClick={() => setMobilePane("editor")} className={`cp-btn ${mobilePane === "editor" ? "cp-btn-active" : ""}`}>Editor</button>
        <button type="button" onClick={() => setMobilePane("preview")} className={`cp-btn ${mobilePane === "preview" ? "cp-btn-active" : ""}`}>Preview &amp; Console</button>
      </div>

      <div ref={workspaceRef} className="cp-workspace" style={{ gridTemplateColumns: showExplorer ? `190px minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)` : `minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)`, userSelect: dragging ? "none" : undefined }}>
        {showExplorer && (
          <aside className="cp-explorer">
            <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 4px 6px" }}>
              <span className="cp-explorer-title" style={{ padding: 0 }}>Explorer</span>
              <button type="button" onClick={() => setShowAddMenu((m) => !m)} className="cp-icon-btn" title="New File or Folder" style={{ padding: "2px" }}><Plus size={13} /></button>
              {showAddMenu && (
                <div style={{ position: "absolute", right: 4, top: "24px", zIndex: 20, background: "#1c1c1c", border: "1px solid #303030", borderRadius: "6px", padding: "4px", display: "flex", flexDirection: "column", minWidth: "110px", boxShadow: "0 8px 20px rgba(0,0,0,0.45)" }}>
                  <button type="button" onClick={() => { setShowAddMenu(false); setCreatingFile(true); setNewFileName(""); }} className="cp-file-btn" style={{ padding: "5px 8px" }}>New File</button>
                  <button type="button" onClick={() => { setShowAddMenu(false); setCreatingFolder(true); setNewFolderName(""); }} className="cp-file-btn" style={{ padding: "5px 8px" }}>New Folder</button>
                </div>
              )}
            </div>
            {creatingFolder && (
              <input
                type="text"
                autoFocus
                placeholder="src"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onBlur={commitNewFolder}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitNewFolder();
                  if (e.key === "Escape") { setCreatingFolder(false); setNewFolderName(""); }
                }}
                style={{ width: "100%", marginBottom: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 8px", fontSize: "12px", fontFamily: "ui-monospace, monospace", outline: "none" }}
              />
            )}
            {creatingFile && (
              <input
                type="text"
                autoFocus
                placeholder="src/utils.js"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                onBlur={commitNewFile}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitNewFile();
                  if (e.key === "Escape") { setCreatingFile(false); setNewFileName(""); }
                }}
                style={{ width: "100%", marginBottom: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 8px", fontSize: "12px", fontFamily: "ui-monospace, monospace", outline: "none" }}
              />
            )}
            {(activeProject.folders ?? []).map((folder) => {
              const isCollapsed = Boolean(collapsedFolders[folder]);
              const folderFiles = files.filter((f) => f.name.startsWith(`${folder}/`));
              return (
                <div key={folder}>
                  <button
                    type="button"
                    onClick={() => setCollapsedFolders((c) => ({ ...c, [folder]: !c[folder] }))}
                    className="cp-file-btn"
                    style={{ color: "#d4d4d4", fontWeight: 600 }}
                  >
                    <span style={{ fontSize: "10px", width: "12px" }}>{isCollapsed ? "▸" : "▾"}</span>
                    <span>{folder}</span>
                  </button>
                  {!isCollapsed && folderFiles.map((f) => (
                    <div key={f.id} style={{ display: "flex", alignItems: "center", gap: "2px", paddingLeft: "14px" }}>
                      <button type="button" onClick={() => openFile(f.id)} className={`cp-file-btn ${activeFile.id === f.id ? "is-active" : ""}`} style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                        <LangBadge lang={f.lang} />
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{f.name.slice(folder.length + 1)}</span>
                      </button>
                      {files.length > 1 && <button type="button" onClick={() => removeFile(f.id)} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer", padding: "0 4px", fontSize: "12px" }}>×</button>}
                    </div>
                  ))}
                </div>
              );
            })}
            {files.filter((f) => !(activeProject.folders ?? []).some((folder) => f.name.startsWith(`${folder}/`))).map((f) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", gap: "2px" }}>
                {renamingId === f.id ? (
                  <input type="text" value={renameValue} autoFocus onChange={(e) => setRenameValue(e.target.value)} onBlur={() => { const t = renameValue.trim(); if (t) updateProject((p) => ({ ...p, files: p.files.map((x) => (x.id === f.id ? { ...x, name: t, lang: inferLang(t) } : x)) })); setRenamingId(null); }} onKeyDown={(e) => { if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur(); if (e.key === "Escape") setRenamingId(null); }} style={{ flex: 1, minWidth: 0, background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 6px", fontSize: "12px" }} />
                ) : (
                  <button type="button" onClick={() => openFile(f.id)} onDoubleClick={() => { setRenamingId(f.id); setRenameValue(f.name); }} className={`cp-file-btn ${activeFile.id === f.id ? "is-active" : ""}`} style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                    <LangBadge lang={f.lang} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</span>
                  </button>
                )}
                {files.length > 1 && <button type="button" onClick={() => removeFile(f.id)} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer", padding: "0 4px", fontSize: "12px" }}>×</button>}
              </div>
            ))}

            <button type="button" onClick={() => setShowPackages((p) => !p)} className="cp-explorer-title" style={{ marginTop: "14px", background: "transparent", border: "none", textAlign: "left", cursor: "pointer" }}>
              {showPackages ? "▾" : "▸"} Packages ({activeProject.packages.length})
            </button>
            {showPackages && (
              <>
                {activeProject.packages.map((pkg) => (
                  <div key={pkg} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 8px", fontSize: "11px", color: "#a3a3a3" }}>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{pkg}</span>
                    <button type="button" onClick={() => updateProject((p) => ({ ...p, packages: p.packages.filter((x) => x !== pkg) }))} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer" }}>×</button>
                  </div>
                ))}
                {addingPkg ? (
                  <input
                    type="text"
                    autoFocus
                    placeholder="canvas-confetti"
                    value={newPkgName}
                    onChange={(e) => setNewPkgName(e.target.value)}
                    onBlur={commitNewPkg}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitNewPkg();
                      if (e.key === "Escape") { setAddingPkg(false); setNewPkgName(""); }
                    }}
                    style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 8px", fontSize: "11px", fontFamily: "ui-monospace, monospace", outline: "none" }}
                  />
                ) : (
                  <button type="button" onClick={() => { setAddingPkg(true); setNewPkgName(""); }} className="cp-file-btn" style={{ color: "#737373", fontSize: "11px" }}>+ Add package</button>
                )}
              </>
            )}
          </aside>
        )}

        <div className={`cp-editor-pane ${mobilePane !== "editor" ? "cp-is-hidden-mobile" : ""}`}>
          <div className="cp-tabs-bar">
            {files.filter((f) => openFileIds.includes(f.id)).map((f) => (
              <div key={f.id} className={`cp-tab ${activeFile.id === f.id ? "is-active" : ""}`} style={{ paddingRight: "6px" }}>
                <button type="button" onClick={() => setActiveFileId(f.id)} style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "transparent", border: "none", color: "inherit", font: "inherit", cursor: "pointer", padding: 0 }}>
                  <LangBadge lang={f.lang} />
                  <span>{f.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => closeTab(f.id)}
                  title={`Close ${f.name}`}
                  style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer", padding: "0 2px", fontSize: "13px", lineHeight: 1 }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {openFileIds.length === 0 ? (
            <div style={{ flex: 1, display: "grid", placeItems: "center", color: "#525252", fontSize: "13px" }}>
              Select a file from Explorer to start editing
            </div>
          ) : (
            <div className="cp-editor-body">
              <div ref={gutterRef} className="cp-gutter" style={{ fontSize: `${fontSize}px` }}>{Array.from({ length: lineCount }, (_, i) => <div key={i}>{i + 1}</div>)}</div>
              <div className="cp-editor-stack">
                <pre ref={highlightRef} aria-hidden="true" className="cp-highlight" style={{ fontSize: `${fontSize}px`, whiteSpace: wordWrap ? "pre-wrap" : "pre" }} dangerouslySetInnerHTML={{ __html: highlightCode(activeFile.content, activeFile.lang) }} />
                <textarea
                  value={activeFile.content}
                  onChange={(e) => { const val = e.target.value; updateProject((p) => ({ ...p, files: p.files.map((f) => (f.id === activeFile.id ? { ...f, content: val } : f)) })); const up = e.currentTarget.value.slice(0, e.currentTarget.selectionStart).split("\n"); setCursor({ ln: up.length, col: up[up.length - 1].length + 1 }); }}
                  onScroll={(e) => { if (highlightRef.current) { highlightRef.current.scrollTop = e.currentTarget.scrollTop; highlightRef.current.scrollLeft = e.currentTarget.scrollLeft; } if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop; }}
                  onKeyDown={(e) => { if (e.key === "Tab") { e.preventDefault(); const el = e.currentTarget; const s = el.selectionStart; const next = activeFile.content.slice(0, s) + "  " + activeFile.content.slice(el.selectionEnd); updateProject((p) => ({ ...p, files: p.files.map((f) => (f.id === activeFile.id ? { ...f, content: next } : f)) })); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 2; }); } else if ((e.metaKey || e.ctrlKey) && (e.key === "Enter" || e.key.toLowerCase() === "s")) { e.preventDefault(); triggerRun(); } }}
                  spellCheck={false}
                  className="cp-textarea"
                  style={{ fontSize: `${fontSize}px`, whiteSpace: wordWrap ? "pre-wrap" : "pre" }}
                />
              </div>
            </div>
          )}
        </div>

        <div role="separator" aria-orientation="vertical" onMouseDown={() => setDragging(true)} className={`cp-resizer ${dragging ? "is-dragging" : ""}`} />

        <div
          className={`cp-right-pane ${mobilePane !== "preview" ? "cp-is-hidden-mobile" : ""}`}
          style={previewFullscreen ? { position: "fixed", inset: 0, zIndex: 50 } : undefined}
        >
          <div className="cp-pane-header">
            <span>Preview · <span style={{ color: "#22c55e" }}>● Live</span></span>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <button type="button" onClick={triggerRun} className="cp-icon-btn" title="Refresh Preview"><RefreshCw size={13} /></button>
              <button type="button" onClick={() => setPreviewDark((d) => !d)} className="cp-btn" style={{ padding: "2px 6px", fontSize: "11px" }}>{previewDark ? "Dark" : "Light"}</button>
              <button type="button" onClick={() => setPreviewFullscreen((f) => !f)} className="cp-icon-btn" title={previewFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}>
                {previewFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
            </div>
          </div>
          <div className="cp-preview-wrap" style={{ background: previewDark ? "#101010" : "#e5e5e5" }}>
            <iframe ref={iframeRef} key={runKey} title="Code Sandbox Preview" sandbox="allow-scripts" srcDoc={srcDoc} style={{ width: viewport }} className="cp-iframe" />
          </div>
          {!consoleCollapsed && (
            <div
              role="separator"
              aria-orientation="horizontal"
              onMouseDown={() => setDraggingConsole(true)}
              style={{ height: "4px", cursor: "row-resize", background: draggingConsole ? "#3b82f6" : "#262626" }}
            />
          )}
          <div className="cp-console" style={{ height: consoleCollapsed ? "34px" : `${consoleHeight}px` }}>
            <div className="cp-console-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span>Console ({visibleLogs.length})</span>
                {!consoleCollapsed && (["all", "log", "error"] as const).map((lvl) => <button key={lvl} type="button" onClick={() => setLogFilter(lvl)} className={`cp-btn ${logFilter === lvl ? "cp-btn-active" : ""}`} style={{ padding: "1px 6px", fontSize: "11px" }}>{lvl}</button>)}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {!consoleCollapsed && <><label className="cp-autorun" style={{ fontSize: "11px" }}><input type="checkbox" checked={clearOnRun} onChange={(e) => setClearOnRun(e.target.checked)} />Clear on run</label><button type="button" onClick={() => setLogs([])} className="cp-btn" style={{ padding: "2px 8px" }}>Clear</button></>}
                <button type="button" onClick={() => setConsoleCollapsed((c) => !c)} className="cp-btn" style={{ padding: "2px 8px" }}>{consoleCollapsed ? "Expand" : "Minimize"}</button>
              </div>
            </div>
            {!consoleCollapsed && (
              <>
                <div className="cp-console-logs">
                  {visibleLogs.length === 0 ? <div style={{ color: "#525252" }}>No console output yet.</div> : visibleLogs.map((l, i) => <div key={i} style={{ color: l.level === "error" ? "#f87171" : l.level === "warn" ? "#fbbf24" : "#e5e5e5" }}><span style={{ color: "#525252" }}>[{l.time}]</span> {l.line ? `[L${l.line}] ` : ""}&gt; {l.text}</div>)}
                  <div ref={consoleEndRef} />
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const raw = replInput.trim();
                    if (!raw) return;
                    setReplHistory((h) => [raw, ...h.slice(0, 29)]);
                    setReplIdx(-1);
                    const time = new Date().toLocaleTimeString([], { hour12: false });
                    if (raw === "clear") {
                      setLogs([]);
                    } else if (raw === "help") {
                      setLogs((prev) => [...prev, { level: "log", time, text: "Commands: clear, files, run, help — or any JS expression" }]);
                    } else if (raw === "files") {
                      setLogs((prev) => [...prev, { level: "log", time, text: files.map((f) => f.name).join("  ") }]);
                    } else if (raw === "run") {
                      triggerRun();
                    } else {
                      iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", token: sessionToken, code: raw }, "*");
                    }
                    setReplInput("");
                  }}
                  style={{ display: "flex", gap: "6px", borderTop: "1px solid #262626", paddingTop: "4px", marginTop: "4px" }}
                >
                  <span style={{ color: "#3b82f6" }}>&gt;</span>
                  <input
                    type="text"
                    value={replInput}
                    onChange={(e) => setReplInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" && replHistory.length > 0) {
                        e.preventDefault();
                        const next = Math.min(replHistory.length - 1, replIdx + 1);
                        setReplIdx(next);
                        setReplInput(replHistory[next]);
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault();
                        const next = replIdx - 1;
                        setReplIdx(next);
                        setReplInput(next >= 0 ? replHistory[next] : "");
                      }
                    }}
                    placeholder="JS or command (help, clear, files, run)..."
                    style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#e5e5e5", fontSize: "12px", fontFamily: "inherit" }}
                  />
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="cp-statusbar">
        <span>Local project · Saved{errorCount > 0 ? ` · ${errorCount} error(s)` : ""}</span>
        <span>Ln {cursor.ln}, Col {cursor.col} · Spaces: 2 · UTF-8 · {activeFile.lang.toUpperCase()}</span>
      </footer>
    </div>
  );
}
