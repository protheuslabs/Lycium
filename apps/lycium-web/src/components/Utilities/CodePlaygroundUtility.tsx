"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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

export function CodePlaygroundUtility() {
  const [projects, setProjects] = useState<SandboxProject[]>(() => [makeProject("My Sandbox", "counter")]);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0].id);
  const [activeFileId, setActiveFileId] = useState("html");
  const [pendingShared, setPendingShared] = useState<SandboxProject | null>(null);
  const [newFileName, setNewFileName] = useState("");
  const [newPkg, setNewPkg] = useState("");
  const [showExplorer, setShowExplorer] = useState(true);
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
  const [showFind, setShowFind] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [runKey, setRunKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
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

  const { srcDoc, blobUrls } = useMemo(() => buildSandboxedSrcDoc(activeProject, sessionToken), [activeProject, sessionToken]);

  useEffect(() => {
    return () => {
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [blobUrls]);

  const triggerRun = () => {
    if (clearOnRun) setLogs([]);
    setRunKey((k) => k + 1);
  };

  const loadPreset = (key: string) => {
    const p = PRESETS[key];
    if (!p) return;
    updateProject((proj) => ({
      ...proj,
      packages: p.packages ?? [],
      files: [
        { id: "html", name: "index.html", lang: "html", content: p.html },
        { id: "css", name: "styles.css", lang: "css", content: p.css },
        { id: "js", name: "script.js", lang: "js", content: p.js },
      ],
    }));
    setActiveFileId("html");
    setLogs([]);
    setRunKey((k) => k + 1);
  };

  const createProject = () => {
    const name = window.prompt("New project name:", `Project ${projects.length + 1}`);
    if (!name?.trim()) return;
    const proj = makeProject(name.trim(), "counter");
    setProjects((prev) => [...prev, proj]);
    setActiveProjectId(proj.id);
    setActiveFileId(proj.files[0].id);
  };

  const duplicateProject = () => {
    const copy: SandboxProject = { ...activeProject, id: crypto.randomUUID(), name: `${activeProject.name} (Copy)`, files: activeProject.files.map((f) => ({ ...f })) };
    setProjects((prev) => [...prev, copy]);
    setActiveProjectId(copy.id);
  };

  const deleteProject = () => {
    if (projects.length <= 1 || !window.confirm(`Delete project "${activeProject.name}"?`)) return;
    const next = projects.filter((p) => p.id !== activeProject.id);
    setProjects(next);
    setActiveProjectId(next[0].id);
    setActiveFileId(next[0].files[0]?.id ?? "html");
  };

  const addFile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    const name = trimmed.includes(".") ? trimmed : `${trimmed}.js`;
    const id = `${Date.now()}-${name}`;
    updateProject((proj) => ({ ...proj, files: [...proj.files, { id, name, lang: inferLang(name), content: "" }] }));
    setActiveFileId(id);
    setNewFileName("");
  };

  const removeFile = (id: string) => {
    if (files.length <= 1) return;
    const target = files.find((f) => f.id === id);
    if (target && !window.confirm(`Delete "${target.name}"?`)) return;
    const next = files.filter((f) => f.id !== id);
    updateProject((proj) => ({ ...proj, files: next }));
    if (activeFileId === id) setActiveFileId(next[0].id);
  };

  const addPackage = (e: React.FormEvent) => {
    e.preventDefault();
    const pkg = newPkg.trim();
    if (!pkg || activeProject.packages.includes(pkg)) return;
    updateProject((proj) => ({ ...proj, packages: [...proj.packages, pkg] }));
    setNewPkg("");
  };

  const openInNewTab = () => {
    const escaped = srcDoc.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const wrapper = `<!doctype html><html><body style="margin:0;overflow:hidden"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh" srcdoc="${escaped}"></iframe></body></html>`;
    const url = URL.createObjectURL(new Blob([wrapper], { type: "text/html" }));
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const lineCount = activeFile.content.split("\n").length;
  const visibleLogs = logs.filter((l) => logFilter === "all" || l.level === logFilter);

  return (
    <div className="cp-ide">
      {pendingShared && (
        <div className="cp-toolbar" style={{ background: "#1e293b", borderBottom: "1px solid #3b82f6" }}>
          <span style={{ fontSize: "12px" }}>Shared project detected ({pendingShared.files.length} files). Review before running untrusted code.</span>
          <div className="cp-toolbar-group">
            <button
              type="button"
              onClick={() => {
                setProjects((prev) => [...prev, pendingShared]);
                setActiveProjectId(pendingShared.id);
                setActiveFileId(pendingShared.files[0]?.id ?? "html");
                setPendingShared(null);
              }}
              className="cp-btn cp-btn-primary"
            >
              Save as New Project &amp; Run
            </button>
            <button type="button" onClick={() => setPendingShared(null)} className="cp-btn">Dismiss</button>
          </div>
        </div>
      )}

      <div className="cp-toolbar">
        <div className="cp-toolbar-group">
          <button type="button" onClick={() => setShowExplorer((s) => !s)} className="cp-btn">{showExplorer ? "Hide Files" : "Files"}</button>
          <select value={activeProject.id} onChange={(e) => { setActiveProjectId(e.target.value); const np = projects.find((p) => p.id === e.target.value); if (np?.files[0]) setActiveFileId(np.files[0].id); }} className="cp-select">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={createProject} className="cp-btn">+ Project</button>
          <button type="button" onClick={duplicateProject} className="cp-btn">Dup</button>
          {projects.length > 1 && <button type="button" onClick={deleteProject} className="cp-btn">Del</button>}
          <select onChange={(e) => { if (e.target.value) loadPreset(e.target.value); }} defaultValue="" className="cp-select">
            <option value="" disabled>Templates...</option>
            {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <label className="cp-autorun"><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(e) => updateProject((p) => ({ ...p, tailwind: e.target.checked }))} />Tailwind</label>
          <button type="button" onClick={() => setShowSettings((s) => !s)} className={`cp-btn ${showSettings ? "cp-btn-active" : ""}`}>Settings</button>
        </div>

        <div className="cp-toolbar-group">
          {(["100%", "768px", "375px"] as const).map((vp) => (
            <button key={vp} type="button" onClick={() => setViewport(vp)} className={`cp-btn ${viewport === vp ? "cp-btn-active" : ""}`}>
              {vp === "100%" ? "Desktop" : vp === "768px" ? "Tablet" : "Mobile"}
            </button>
          ))}
          <button type="button" onClick={() => setShowFind((f) => !f)} className="cp-btn">Find</button>
          <button type="button" onClick={async () => { const enc = btoa(encodeURIComponent(JSON.stringify(files))); await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#code=${enc}`); setShared(true); setTimeout(() => setShared(false), 1500); }} className="cp-btn">{shared ? "Link Copied!" : "Share"}</button>
          <button type="button" onClick={openInNewTab} className="cp-btn">Open Tab</button>
          <button type="button" onClick={triggerRun} className="cp-btn cp-btn-primary">Run</button>
        </div>
      </div>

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

      {showFind && (
        <div className="cp-toolbar" style={{ background: "#121212", padding: "6px 12px" }}>
          <div className="cp-toolbar-group">
            <input type="text" placeholder="Find..." value={findQuery} onChange={(e) => setFindQuery(e.target.value)} className="cp-select" />
            <input type="text" placeholder="Replace..." value={replaceQuery} onChange={(e) => setReplaceQuery(e.target.value)} className="cp-select" />
            <button type="button" onClick={() => { if (!findQuery) return; updateProject((proj) => ({ ...proj, files: proj.files.map((f) => (f.id === activeFile.id ? { ...f, content: activeFile.content.split(findQuery).join(replaceQuery) } : f)) })); }} className="cp-btn">Replace All</button>
          </div>
          <button type="button" onClick={() => setShowFind(false)} className="cp-btn">Close</button>
        </div>
      )}

      <div className="cp-mobile-tabs">
        <button type="button" onClick={() => setMobilePane("editor")} className={`cp-btn ${mobilePane === "editor" ? "cp-btn-active" : ""}`}>Editor</button>
        <button type="button" onClick={() => setMobilePane("preview")} className={`cp-btn ${mobilePane === "preview" ? "cp-btn-active" : ""}`}>Preview &amp; Console</button>
      </div>

      <div ref={workspaceRef} className="cp-workspace" style={{ gridTemplateColumns: showExplorer ? `190px minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)` : `minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)`, userSelect: dragging ? "none" : undefined }}>
        {showExplorer && (
          <aside className="cp-explorer">
            <div className="cp-explorer-title">Explorer</div>
            <form onSubmit={addFile} style={{ display: "flex", gap: "4px", padding: "0 4px 8px" }}>
              <input type="text" placeholder="new.js" value={newFileName} onChange={(e) => setNewFileName(e.target.value)} style={{ minWidth: 0, flex: 1, background: "#1c1c1c", color: "#e5e5e5", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px", fontSize: "11px" }} />
              <button type="submit" className="cp-btn" style={{ padding: "3px 7px" }}>+</button>
            </form>
            {files.map((f) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", gap: "2px" }}>
                {renamingId === f.id ? (
                  <input type="text" value={renameValue} autoFocus onChange={(e) => setRenameValue(e.target.value)} onBlur={() => { const t = renameValue.trim(); if (t) updateProject((p) => ({ ...p, files: p.files.map((x) => (x.id === f.id ? { ...x, name: t, lang: inferLang(t) } : x)) })); setRenamingId(null); }} onKeyDown={(e) => { if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur(); if (e.key === "Escape") setRenamingId(null); }} style={{ flex: 1, minWidth: 0, background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 6px", fontSize: "12px" }} />
                ) : (
                  <button type="button" onClick={() => setActiveFileId(f.id)} onDoubleClick={() => { setRenamingId(f.id); setRenameValue(f.name); }} className={`cp-file-btn ${activeFile.id === f.id ? "is-active" : ""}`} style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                    <span style={{ fontSize: "9px", color: "#737373", textTransform: "uppercase" }}>{f.lang}</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</span>
                  </button>
                )}
                {files.length > 1 && <button type="button" onClick={() => removeFile(f.id)} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer", padding: "0 4px", fontSize: "12px" }}>×</button>}
              </div>
            ))}
            <div className="cp-explorer-title" style={{ marginTop: "14px" }}>Packages (esm.sh)</div>
            <form onSubmit={addPackage} style={{ display: "flex", gap: "4px", padding: "0 4px 6px" }}>
              <input type="text" placeholder="canvas-confetti" value={newPkg} onChange={(e) => setNewPkg(e.target.value)} style={{ minWidth: 0, flex: 1, background: "#1c1c1c", color: "#e5e5e5", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px", fontSize: "11px" }} />
              <button type="submit" className="cp-btn" style={{ padding: "3px 7px" }}>+</button>
            </form>
            {activeProject.packages.map((pkg) => (
              <div key={pkg} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 8px", fontSize: "11px", color: "#a3a3a3" }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{pkg}</span>
                <button type="button" onClick={() => updateProject((p) => ({ ...p, packages: p.packages.filter((x) => x !== pkg) }))} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer" }}>×</button>
              </div>
            ))}
          </aside>
        )}

        <div className={`cp-editor-pane ${mobilePane !== "editor" ? "cp-is-hidden-mobile" : ""}`}>
          <div style={{ display: "flex", gap: "2px", padding: "4px 8px 0", background: "#121212", borderBottom: "1px solid #262626", overflowX: "auto" }}>
            {files.map((f) => (
              <button key={f.id} type="button" onClick={() => setActiveFileId(f.id)} style={{ padding: "5px 10px", fontSize: "12px", fontFamily: "ui-monospace, monospace", border: "none", borderTopLeftRadius: "6px", borderTopRightRadius: "6px", cursor: "pointer", background: activeFile.id === f.id ? "#0d0d0d" : "transparent", color: activeFile.id === f.id ? "#ffffff" : "#737373" }}>{f.name}</button>
            ))}
          </div>
          <div className="cp-pane-header">
            <span>{activeFile.name}</span>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span>Ln {cursor.ln}, Col {cursor.col} · {lineCount} lines</span>
              <button type="button" onClick={async () => { await navigator.clipboard.writeText(activeFile.content); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="cp-btn" style={{ padding: "2px 8px" }}>{copied ? "Copied!" : "Copy"}</button>
            </div>
          </div>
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
        </div>

        <div role="separator" aria-orientation="vertical" onMouseDown={() => setDragging(true)} className={`cp-resizer ${dragging ? "is-dragging" : ""}`} />

        <div className={`cp-right-pane ${mobilePane !== "preview" ? "cp-is-hidden-mobile" : ""}`}>
          <div className="cp-pane-header">
            <span>Preview ({viewport === "100%" ? "Desktop" : viewport}) · <span style={{ color: "#22c55e" }}>● Live</span></span>
            <button type="button" onClick={() => setPreviewDark((d) => !d)} className="cp-btn" style={{ padding: "1px 6px", fontSize: "11px" }}>{previewDark ? "Dark Canvas" : "Light Canvas"}</button>
          </div>
          <div className="cp-preview-wrap" style={{ background: previewDark ? "#101010" : "#e5e5e5" }}>
            <iframe ref={iframeRef} key={runKey} title="Code Sandbox Preview" sandbox="allow-scripts" srcDoc={srcDoc} style={{ width: viewport }} className="cp-iframe" />
          </div>
          <div className="cp-console" style={{ height: consoleCollapsed ? "34px" : "140px" }}>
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
                <form onSubmit={(e) => { e.preventDefault(); if (!replInput.trim()) return; iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", token: sessionToken, code: replInput }, "*"); setReplInput(""); }} style={{ display: "flex", gap: "6px", borderTop: "1px solid #262626", paddingTop: "4px", marginTop: "4px" }}>
                  <span style={{ color: "#3b82f6" }}>&gt;</span>
                  <input type="text" value={replInput} onChange={(e) => setReplInput(e.target.value)} placeholder="Evaluate JS in preview..." style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#e5e5e5", fontSize: "12px", fontFamily: "inherit" }} />
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
