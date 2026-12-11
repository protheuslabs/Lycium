"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import "./codePlayground.css";

const PROJECTS_KEY = "lycium_code_sandbox_projects_v1";

interface ConsoleEntry {
  level: "log" | "warn" | "error";
  text: string;
  line?: number;
  time: string;
}

interface IdeFile {
  id: string;
  name: string;
  lang: "html" | "css" | "js";
  content: string;
}

interface SandboxProject {
  id: string;
  name: string;
  files: IdeFile[];
  packages: string[];
  tailwind?: boolean;
}

const PRESETS: Record<string, { label: string; html: string; css: string; js: string; packages?: string[] }> = {
  counter: {
    label: "Interactive Counter",
    html: `<div class="card">\n  <h2>Counter</h2>\n  <p id="count">0</p>\n  <div class="row">\n    <button id="dec">-</button>\n    <button id="inc">+</button>\n  </div>\n</div>`,
    css: `body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f7f7f8; color: #171717; }\n.card { background: #fff; border: 1px solid #e2e2e5; border-radius: 10px; padding: 24px 32px; text-align: center; }\n#count { font-size: 2.5rem; font-weight: 700; margin: 12px 0; }\n.row { display: flex; gap: 8px; justify-content: center; }\nbutton { padding: 8px 16px; border-radius: 6px; border: 1px solid #e2e2e5; background: #2563eb; color: #fff; font-weight: 600; cursor: pointer; }`,
    js: `let n = 0;\nconst el = document.getElementById("count");\ndocument.getElementById("inc").onclick = () => { n++; el.textContent = n; console.log("Incremented:", { count: n }); };\ndocument.getElementById("dec").onclick = () => { n--; el.textContent = n; console.log("Decremented:", { count: n }); };\nconsole.log("Counter initialized");`,
  },
  canvas: {
    label: "Canvas Wave",
    html: `<canvas id="c" width="420" height="220"></canvas>`,
    css: `body { margin: 0; display: grid; place-items: center; min-height: 100vh; background: #101010; }\ncanvas { border: 1px solid #303030; border-radius: 8px; }`,
    js: `const c = document.getElementById("c");\nconst ctx = c.getContext("2d");\nlet t = 0;\nfunction draw() {\n  ctx.fillStyle = "#101010";\n  ctx.fillRect(0, 0, c.width, c.height);\n  ctx.strokeStyle = "#3b82f6";\n  ctx.lineWidth = 2;\n  ctx.beginPath();\n  for (let x = 0; x < c.width; x++) {\n    const y = c.height / 2 + Math.sin(x * 0.03 + t) * 40;\n    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);\n  }\n  ctx.stroke();\n  t += 0.05;\n  requestAnimationFrame(draw);\n}\ndraw();\nconsole.log("Wave animation started");`,
  },
  fetchDemo: {
    label: "Fetch API Demo",
    html: `<div class="wrap">\n  <button id="load">Load Todo</button>\n  <pre id="out">Click to fetch...</pre>\n</div>`,
    css: `body { font-family: system-ui, sans-serif; padding: 24px; background: #f7f7f8; color: #171717; }\nbutton { padding: 8px 14px; border-radius: 6px; border: none; background: #2563eb; color: #fff; cursor: pointer; }\npre { background: #fff; border: 1px solid #e2e2e5; padding: 12px; border-radius: 8px; margin-top: 12px; }`,
    js: `document.getElementById("load").onclick = async () => {\n  const res = await fetch("https://jsonplaceholder.typicode.com/todos/1");\n  const data = await res.json();\n  document.getElementById("out").textContent = JSON.stringify(data, null, 2);\n  console.log("Fetched todo:", data);\n};`,
  },
  gridCard: {
    label: "CSS Grid Layout",
    html: `<div class="grid">\n  <div class="tile">1</div>\n  <div class="tile">2</div>\n  <div class="tile">3</div>\n  <div class="tile">4</div>\n</div>`,
    css: `body { font-family: system-ui, sans-serif; padding: 24px; background: #101010; color: #f5f5f5; }\n.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }\n.tile { background: #181818; border: 1px solid #303030; border-radius: 8px; padding: 28px; text-align: center; font-weight: 700; }`,
    js: `console.log("Grid rendered");`,
  },
};

function makeProject(name: string, presetKey = "counter"): SandboxProject {
  const p = PRESETS[presetKey] ?? PRESETS.counter;
  return {
    id: crypto.randomUUID(),
    name,
    packages: p.packages ?? [],
    tailwind: false,
    files: [
      { id: "html", name: "index.html", lang: "html", content: p.html },
      { id: "css", name: "styles.css", lang: "css", content: p.css },
      { id: "js", name: "script.js", lang: "js", content: p.js },
    ],
  };
}

function inferLang(name: string): "html" | "css" | "js" {
  const lower = name.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".css")) return "css";
  return "js";
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function highlightCode(code: string, lang: "html" | "css" | "js"): string {
  let out = escapeHtml(code);
  if (lang === "html") {
    out = out
      .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span style="color:#6a9955">$1</span>')
      .replace(/(&lt;\/?[a-zA-Z0-9-]+)([\s\S]*?)(\/?&gt;)/g, (_, open, attrs, close) => {
        const coloredAttrs = attrs.replace(
          /([a-zA-Z-:]+)(=)("[^"]*"|'[^']*')/g,
          '<span style="color:#9cdcfe">$1</span>$2<span style="color:#ce9178">$3</span>'
        );
        return `<span style="color:#569cd6">${open}</span>${coloredAttrs}<span style="color:#569cd6">${close}</span>`;
      });
  } else if (lang === "css") {
    out = out
      .replace(/(\/\*[\s\S]*?\*\/)/g, '<span style="color:#6a9955">$1</span>')
      .replace(/([a-zA-Z-]+)(\s*:)/g, '<span style="color:#9cdcfe">$1</span>$2')
      .replace(/(#[0-9a-fA-F]{3,8}\b)/g, '<span style="color:#ce9178">$1</span>')
      .replace(/\b(\d+(?:px|rem|em|vh|vw|%|s|ms)?)\b/g, '<span style="color:#b5cea8">$1</span>');
  } else {
    out = out
      .replace(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, '<span style="color:#6a9955">$1</span>')
      .replace(/("[^"\n]*"|'[^'\n]*'|`[^`]*`)/g, '<span style="color:#ce9178">$1</span>')
      .replace(/\b(const|let|var|function|return|if|else|for|while|switch|case|break|new|class|import|export|from|async|await|true|false|null|undefined)\b/g, '<span style="color:#569cd6">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span style="color:#b5cea8">$1</span>');
  }
  return out + "\n";
}

export function CodePlaygroundUtility() {
  const [projects, setProjects] = useState<SandboxProject[]>(() => [makeProject("My Sandbox", "counter")]);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0].id);
  const [activeFileId, setActiveFileId] = useState("html");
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
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const hash = window.location.hash;
      if (hash.startsWith("#code=")) {
        const decoded = JSON.parse(decodeURIComponent(atob(hash.slice(6))));
        if (Array.isArray(decoded) && decoded.length > 0) {
          const sharedProj: SandboxProject = { id: "shared", name: "Shared Sandbox", files: decoded, packages: [] };
          setProjects([sharedProj]);
          setActiveProjectId(sharedProj.id);
          setActiveFileId(decoded[0].id);
          return;
        }
      }
      const saved = localStorage.getItem(PROJECTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setProjects(parsed);
          setActiveProjectId(parsed[0].id);
          setActiveFileId(parsed[0].files[0]?.id ?? "html");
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
      if (e.data && e.data.source === "lycium-playground") {
        const time = new Date().toLocaleTimeString([], { hour12: false });
        setLogs((prev) => [...prev.slice(-49), { level: e.data.level, text: e.data.text, line: e.data.line, time }]);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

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
    if (!autoRun) return;
    const t = setTimeout(() => setRunKey((k) => k + 1), 400);
    return () => clearTimeout(t);
  }, [activeProject, autoRun]);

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
    const copy: SandboxProject = {
      ...activeProject,
      id: crypto.randomUUID(),
      name: `${activeProject.name} (Copy)`,
      files: activeProject.files.map((f) => ({ ...f })),
    };
    setProjects((prev) => [...prev, copy]);
    setActiveProjectId(copy.id);
  };

  const deleteProject = () => {
    if (projects.length <= 1) return;
    if (!window.confirm(`Delete project "${activeProject.name}"?`)) return;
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

  const htmlAll = files.filter((f) => f.lang === "html").map((f) => f.content).join("\n");
  const cssAll = files.filter((f) => f.lang === "css").map((f) => f.content).join("\n");
  const jsFiles = files.filter((f) => f.lang === "js");

  const srcDoc = useMemo(() => {
    const imports: Record<string, string> = {};
    for (const pkg of activeProject.packages) {
      imports[pkg] = `https://esm.sh/${pkg}`;
    }
    for (const jf of jsFiles) {
      const blobUrl = URL.createObjectURL(new Blob([jf.content], { type: "application/javascript" }));
      imports[`./${jf.name}`] = blobUrl;
    }
    const entryScript = jsFiles[0]?.name ? `import "./${jsFiles[0].name}";` : "";
    const tailwindTag = activeProject.tailwind ? `<script src="https://cdn.tailwindcss.com"><\/script>` : "";
    const consoleBridge = `<script>
      (function(){
        const fmt = a => typeof a === "object" ? JSON.stringify(a, null, 2) : String(a);
        const send = (level, args, line) => parent.postMessage({ source: "lycium-playground", level, text: args.map(fmt).join(" "), line }, "*");
        ["log","warn","error"].forEach(l => { const orig = console[l]; console[l] = (...a) => { send(l, a); orig.apply(console, a); }; });
        window.onerror = (msg, _src, line) => send("error", [msg], line);
        window.addEventListener("message", (ev) => {
          if (ev.data && ev.data.type === "lycium-repl") {
            try { send("log", [eval(ev.data.code)]); } catch (err) { send("error", [err.message]); }
          }
        });
      })();
    <\/script>`;

    return `<!doctype html><html><head>${tailwindTag}<style>${cssAll}</style>${consoleBridge}<script type="importmap">${JSON.stringify({ imports })}<\/script></head><body>${htmlAll}<script type="module">${entryScript}<\/script></body></html>`;
  }, [htmlAll, cssAll, jsFiles, activeProject.packages, activeProject.tailwind]);

  const evalRepl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replInput.trim()) return;
    iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", code: replInput }, "*");
    setReplInput("");
  };

  const replaceAllInFile = () => {
    if (!findQuery) return;
    const next = activeFile.content.split(findQuery).join(replaceQuery);
    updateProject((proj) => ({
      ...proj,
      files: proj.files.map((f) => (f.id === activeFile.id ? { ...f, content: next } : f)),
    }));
  };

  const openInNewTab = () => {
    const url = URL.createObjectURL(new Blob([srcDoc], { type: "text/html" }));
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const copyActiveFile = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const shareSandbox = async () => {
    const encoded = btoa(encodeURIComponent(JSON.stringify(files)));
    const url = `${window.location.origin}${window.location.pathname}#code=${encoded}`;
    await navigator.clipboard.writeText(url);
    setShared(true);
    setTimeout(() => setShared(false), 1500);
  };

  const formatActiveFile = () => {
    const cleaned = activeFile.content.split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").trim();
    updateProject((proj) => ({
      ...proj,
      files: proj.files.map((f) => (f.id === activeFile.id ? { ...f, content: cleaned } : f)),
    }));
  };

  const downloadHtml = () => {
    const jsAll = jsFiles.map((f) => f.content).join("\n");
    const cleanDoc = `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8" />\n<style>\n${cssAll}\n</style>\n</head>\n<body>\n${htmlAll}\n<script>\n${jsAll}\n</script>\n</body>\n</html>`;
    const url = URL.createObjectURL(new Blob([cleanDoc], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "index.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportProjectJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(activeProject, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeProject.name.toLowerCase().replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateCursor = (el: HTMLTextAreaElement) => {
    const upTo = el.value.slice(0, el.selectionStart);
    const lines = upTo.split("\n");
    setCursor({ ln: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  const lineCount = activeFile.content.split("\n").length;
  const visibleLogs = logs.filter((l) => logFilter === "all" || l.level === logFilter);

  return (
    <div className="cp-ide">
      <div className="cp-toolbar">
        <div className="cp-toolbar-group">
          <button type="button" onClick={() => setShowExplorer((s) => !s)} className="cp-btn" title="Toggle Explorer">
            {showExplorer ? "Hide Files" : "Files"}
          </button>
          <select
            value={activeProject.id}
            onChange={(e) => {
              setActiveProjectId(e.target.value);
              const nextProj = projects.find((p) => p.id === e.target.value);
              if (nextProj?.files[0]) setActiveFileId(nextProj.files[0].id);
            }}
            className="cp-select"
            title="Switch project"
          >
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={createProject} className="cp-btn">+ Project</button>
          <button type="button" onClick={duplicateProject} className="cp-btn" title="Duplicate project">Dup</button>
          {projects.length > 1 && <button type="button" onClick={deleteProject} className="cp-btn" title="Delete project">Del</button>}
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
          <button type="button" onClick={shareSandbox} className="cp-btn">{shared ? "Link Copied!" : "Share"}</button>
          <button type="button" onClick={exportProjectJson} className="cp-btn">JSON</button>
          <button type="button" onClick={openInNewTab} className="cp-btn">Open Tab</button>
          <button type="button" onClick={downloadHtml} className="cp-btn">Export HTML</button>
          <button type="button" onClick={triggerRun} className="cp-btn cp-btn-primary">Run</button>
        </div>
      </div>

      {showSettings && (
        <div className="cp-toolbar" style={{ background: "#121212", padding: "6px 12px" }}>
          <div className="cp-toolbar-group">
            <label className="cp-autorun"><input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} />Auto-run</label>
            <label className="cp-autorun"><input type="checkbox" checked={wordWrap} onChange={(e) => setWordWrap(e.target.checked)} />Word Wrap</label>
            <label className="cp-autorun">
              Font:
              <select value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="cp-select">
                {[12, 13, 14, 16].map((sz) => <option key={sz} value={sz}>{sz}px</option>)}
              </select>
            </label>
          </div>
          <button type="button" onClick={() => setShowSettings(false)} className="cp-btn">Close</button>
        </div>
      )}

      {showFind && (
        <div className="cp-toolbar" style={{ background: "#121212", padding: "6px 12px" }}>
          <div className="cp-toolbar-group">
            <input type="text" placeholder="Find..." value={findQuery} onChange={(e) => setFindQuery(e.target.value)} className="cp-select" />
            <input type="text" placeholder="Replace..." value={replaceQuery} onChange={(e) => setReplaceQuery(e.target.value)} className="cp-select" />
            <button type="button" onClick={replaceAllInFile} className="cp-btn">Replace All</button>
          </div>
          <button type="button" onClick={() => setShowFind(false)} className="cp-btn">Close</button>
        </div>
      )}

      <div className="cp-mobile-tabs">
        <button type="button" onClick={() => setMobilePane("editor")} className={`cp-btn ${mobilePane === "editor" ? "cp-btn-active" : ""}`}>Editor</button>
        <button type="button" onClick={() => setMobilePane("preview")} className={`cp-btn ${mobilePane === "preview" ? "cp-btn-active" : ""}`}>Preview &amp; Console</button>
      </div>

      <div
        ref={workspaceRef}
        className="cp-workspace"
        style={{
          gridTemplateColumns: showExplorer
            ? `190px minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)`
            : `minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)`,
          userSelect: dragging ? "none" : undefined,
        }}
      >
        {showExplorer && (
          <aside className="cp-explorer">
            <div className="cp-explorer-title">Explorer</div>
            <form onSubmit={addFile} style={{ display: "flex", gap: "4px", padding: "0 4px 8px" }}>
              <input
                type="text"
                placeholder="new.js"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                style={{ minWidth: 0, flex: 1, background: "#1c1c1c", color: "#e5e5e5", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px", fontSize: "11px" }}
              />
              <button type="submit" className="cp-btn" style={{ padding: "3px 7px" }} title="Add file">+</button>
            </form>
            {files.map((f) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", gap: "2px" }}>
                {renamingId === f.id ? (
                  <input
                    type="text"
                    value={renameValue}
                    autoFocus
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => {
                      const trimmed = renameValue.trim();
                      if (trimmed) {
                        updateProject((proj) => ({
                          ...proj,
                          files: proj.files.map((x) => (x.id === f.id ? { ...x, name: trimmed, lang: inferLang(trimmed) } : x)),
                        }));
                      }
                      setRenamingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur();
                      if (e.key === "Escape") setRenamingId(null);
                    }}
                    style={{ flex: 1, minWidth: 0, background: "#1c1c1c", color: "#ffffff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 6px", fontSize: "12px", fontFamily: "ui-monospace, monospace" }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveFileId(f.id)}
                    onDoubleClick={() => { setRenamingId(f.id); setRenameValue(f.name); }}
                    title="Double-click to rename"
                    className={`cp-file-btn ${activeFile.id === f.id ? "is-active" : ""}`}
                    style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}
                  >
                    <span style={{ fontSize: "9px", color: "#737373", textTransform: "uppercase" }}>{f.lang}</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</span>
                  </button>
                )}
                {files.length > 1 && (
                  <button type="button" onClick={() => removeFile(f.id)} title={`Delete ${f.name}`} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer", padding: "0 4px", fontSize: "12px" }}>×</button>
                )}
              </div>
            ))}

            <div className="cp-explorer-title" style={{ marginTop: "14px" }}>Packages (esm.sh)</div>
            <form onSubmit={addPackage} style={{ display: "flex", gap: "4px", padding: "0 4px 6px" }}>
              <input
                type="text"
                placeholder="canvas-confetti"
                value={newPkg}
                onChange={(e) => setNewPkg(e.target.value)}
                style={{ minWidth: 0, flex: 1, background: "#1c1c1c", color: "#e5e5e5", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px", fontSize: "11px" }}
              />
              <button type="submit" className="cp-btn" style={{ padding: "3px 7px" }} title="Add npm package">+</button>
            </form>
            {activeProject.packages.map((pkg) => (
              <div key={pkg} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 8px", fontSize: "11px", color: "#a3a3a3" }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{pkg}</span>
                <button
                  type="button"
                  onClick={() => updateProject((proj) => ({ ...proj, packages: proj.packages.filter((x) => x !== pkg) }))}
                  style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer" }}
                >
                  ×
                </button>
              </div>
            ))}
          </aside>
        )}

        <div className={`cp-editor-pane ${mobilePane !== "editor" ? "cp-is-hidden-mobile" : ""}`}>
          <div style={{ display: "flex", gap: "2px", padding: "4px 8px 0", background: "#121212", borderBottom: "1px solid #262626", overflowX: "auto" }}>
            {files.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFileId(f.id)}
                style={{
                  padding: "5px 10px",
                  fontSize: "12px",
                  fontFamily: "ui-monospace, monospace",
                  border: "none",
                  borderTopLeftRadius: "6px",
                  borderTopRightRadius: "6px",
                  cursor: "pointer",
                  background: activeFile.id === f.id ? "#0d0d0d" : "transparent",
                  color: activeFile.id === f.id ? "#ffffff" : "#737373",
                }}
              >
                {f.name}
              </button>
            ))}
          </div>
          <div className="cp-pane-header">
            <span>{activeFile.name}</span>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span title="Cmd+Enter Run · Tab Indent · Cmd+F Find">Ln {cursor.ln}, Col {cursor.col} · {lineCount} lines</span>
              <button type="button" onClick={formatActiveFile} className="cp-btn" style={{ padding: "2px 8px" }}>Format</button>
              <button type="button" onClick={copyActiveFile} className="cp-btn" style={{ padding: "2px 8px" }}>{copied ? "Copied!" : "Copy"}</button>
            </div>
          </div>
          <div className="cp-editor-body">
            <div ref={gutterRef} className="cp-gutter" style={{ fontSize: `${fontSize}px` }}>
              {Array.from({ length: lineCount }, (_, i) => <div key={i}>{i + 1}</div>)}
            </div>
            <div className="cp-editor-stack">
              <pre
                ref={highlightRef}
                aria-hidden="true"
                className="cp-highlight"
                style={{ fontSize: `${fontSize}px`, whiteSpace: wordWrap ? "pre-wrap" : "pre" }}
                dangerouslySetInnerHTML={{ __html: highlightCode(activeFile.content, activeFile.lang) }}
              />
              <textarea
                value={activeFile.content}
                onChange={(e) => {
                  const val = e.target.value;
                  updateProject((proj) => ({
                    ...proj,
                    files: proj.files.map((f) => (f.id === activeFile.id ? { ...f, content: val } : f)),
                  }));
                  updateCursor(e.currentTarget);
                }}
                onClick={(e) => updateCursor(e.currentTarget)}
                onKeyUp={(e) => updateCursor(e.currentTarget)}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (highlightRef.current) {
                    highlightRef.current.scrollTop = el.scrollTop;
                    highlightRef.current.scrollLeft = el.scrollLeft;
                  }
                  if (gutterRef.current) gutterRef.current.scrollTop = el.scrollTop;
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
                    e.preventDefault();
                    setShowFind(true);
                  } else if (e.key === "Tab") {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    if (activeFile.lang === "html" && activeFile.content.slice(Math.max(0, start - 1), start) === "!") {
                      const boilerplate = `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Document</title>\n</head>\n<body>\n  \n</body>\n</html>`;
                      const next = activeFile.content.slice(0, start - 1) + boilerplate + activeFile.content.slice(end);
                      updateProject((proj) => ({
                        ...proj,
                        files: proj.files.map((f) => (f.id === activeFile.id ? { ...f, content: next } : f)),
                      }));
                      return;
                    }
                    const next = activeFile.content.slice(0, start) + "  " + activeFile.content.slice(end);
                    updateProject((proj) => ({
                      ...proj,
                      files: proj.files.map((f) => (f.id === activeFile.id ? { ...f, content: next } : f)),
                    }));
                    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 2; });
                  } else if ((e.metaKey || e.ctrlKey) && (e.key === "Enter" || e.key.toLowerCase() === "s")) {
                    e.preventDefault();
                    triggerRun();
                  } else if (["(", "[", "{", '"', "'", "`"].includes(e.key)) {
                    const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
                    const close = pairs[e.key];
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const selected = activeFile.content.slice(start, end);
                    const next = activeFile.content.slice(0, start) + e.key + selected + close + activeFile.content.slice(end);
                    updateProject((proj) => ({
                      ...proj,
                      files: proj.files.map((f) => (f.id === activeFile.id ? { ...f, content: next } : f)),
                    }));
                    requestAnimationFrame(() => { el.selectionStart = start + 1; el.selectionEnd = end + 1; });
                  }
                }}
                spellCheck={false}
                className="cp-textarea"
                style={{ fontSize: `${fontSize}px`, whiteSpace: wordWrap ? "pre-wrap" : "pre" }}
              />
            </div>
          </div>
        </div>

        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize editor and preview"
          onMouseDown={() => setDragging(true)}
          className={`cp-resizer ${dragging ? "is-dragging" : ""}`}
        />

        <div className={`cp-right-pane ${mobilePane !== "preview" ? "cp-is-hidden-mobile" : ""}`}>
          <div className="cp-pane-header">
            <span>Preview ({viewport === "100%" ? "Desktop" : viewport}) · <span style={{ color: "#22c55e" }}>● Live</span></span>
            <button type="button" onClick={() => setPreviewDark((d) => !d)} className="cp-btn" style={{ padding: "1px 6px", fontSize: "11px" }}>
              {previewDark ? "Dark Canvas" : "Light Canvas"}
            </button>
          </div>
          <div className="cp-preview-wrap" style={{ background: previewDark ? "#101010" : "#e5e5e5" }}>
            <iframe ref={iframeRef} key={runKey} title="Code Sandbox Preview" sandbox="allow-scripts" srcDoc={srcDoc} style={{ width: viewport }} className="cp-iframe" />
          </div>
          <div className="cp-console" style={{ height: consoleCollapsed ? "34px" : "140px" }}>
            <div className="cp-console-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span>Console ({visibleLogs.length})</span>
                {!consoleCollapsed && (["all", "log", "error"] as const).map((lvl) => (
                  <button key={lvl} type="button" onClick={() => setLogFilter(lvl)} className={`cp-btn ${logFilter === lvl ? "cp-btn-active" : ""}`} style={{ padding: "1px 6px", fontSize: "11px" }}>
                    {lvl}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {!consoleCollapsed && (
                  <>
                    <label className="cp-autorun" style={{ fontSize: "11px" }}>
                      <input type="checkbox" checked={clearOnRun} onChange={(e) => setClearOnRun(e.target.checked)} />
                      Clear on run
                    </label>
                    <button type="button" onClick={() => setLogs([])} className="cp-btn" style={{ padding: "2px 8px" }}>Clear</button>
                  </>
                )}
                <button type="button" onClick={() => setConsoleCollapsed((c) => !c)} className="cp-btn" style={{ padding: "2px 8px" }}>
                  {consoleCollapsed ? "Expand" : "Minimize"}
                </button>
              </div>
            </div>
            {!consoleCollapsed && (
              <>
                <div className="cp-console-logs">
              {visibleLogs.length === 0 ? (
                <div style={{ color: "#525252" }}>No console output yet.</div>
              ) : (
                visibleLogs.map((l, i) => (
                  <div key={i} style={{ color: l.level === "error" ? "#f87171" : l.level === "warn" ? "#fbbf24" : "#e5e5e5" }}>
                    <span style={{ color: "#525252" }}>[{l.time}]</span> {l.line ? `[L${l.line}] ` : ""}&gt; {l.text}
                  </div>
                ))
              )}
              <div ref={consoleEndRef} />
            </div>
            <form onSubmit={evalRepl} style={{ display: "flex", gap: "6px", borderTop: "1px solid #262626", paddingTop: "4px", marginTop: "4px" }}>
              <span style={{ color: "#3b82f6" }}>&gt;</span>
              <input
                type="text"
                value={replInput}
                onChange={(e) => setReplInput(e.target.value)}
                placeholder="Evaluate JS in preview..."
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#e5e5e5", fontSize: "12px", fontFamily: "inherit" }}
              />
            </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
