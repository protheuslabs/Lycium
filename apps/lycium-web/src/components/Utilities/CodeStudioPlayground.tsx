"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, Maximize2, Minimize2, RotateCcw, Settings, X } from "lucide-react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { PLAYGROUND_LIBRARIES, playgroundConfig, resourceVersion, safeResourceUrl, type PlaygroundConfig, type PlaygroundResource } from "./playgroundPipeline";
import "./codeStudioPlayground.css";

type Layout = "top" | "left" | "right" | "preview" | "editors";
const layouts: [Layout, string][] = [["top", "Editors above"], ["left", "Editors left"], ["right", "Editors right"], ["preview", "Preview only"], ["editors", "Editors only"]];
const storageKey = "lycium.code-studio.playground.layout.v1";

export function CodeStudioPlayground({ project, update, renderEditor, preview, consolePanel, onAddFile, fullscreen, error, onDismissError, resourceStates, locked = false }: {
  project: SandboxProject;
  resourceStates: Record<string,string>;
  locked?: boolean;
  update: (fn: (p: SandboxProject) => SandboxProject) => void;
  renderEditor: (file: SandboxProject["files"][number], id: string, active: boolean) => React.ReactNode;
  preview: React.ReactNode;
  consolePanel: React.ReactNode;
  onAddFile: (lang: "html" | "css" | "js") => void;
  fullscreen: () => void;
  error: string;
  onDismissError: () => void;
}) {
  const [layout, setLayout] = useState<Layout>("top");
  const [ratio, setRatio] = useState(50);
  const [panelSizes, setPanelSizes] = useState([1, 1, 1]);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [mobileEditor, setMobileEditor] = useState<"html" | "css" | "js">("html");
  const [selectedFiles, setSelectedFiles] = useState<Partial<Record<"html" | "css" | "js", string>>>({});
  const [maximized, setMaximized] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [resourceUrl, setResourceUrl] = useState("");
  const [resourceKind, setResourceKind] = useState<PlaygroundResource["kind"]>("css");
  const [resourceError, setResourceError] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      if (layouts.some(([id]) => id === saved.layout)) setLayout(saved.layout);
      if (typeof saved.ratio === "number") setRatio(Math.max(20, Math.min(80, saved.ratio)));
      if (Array.isArray(saved.panelSizes) && saved.panelSizes.length === 3 && saved.panelSizes.every((n: unknown) => typeof n === "number" && n >= 0.25 && n <= 3)) setPanelSizes(saved.panelSizes);
    } catch { /* use defaults */ }
    setReady(true);
  }, []);
  useEffect(() => {
    const openSettings = () => setSettings(true);
    window.addEventListener("lycium-playground-settings", openSettings);
    return () => window.removeEventListener("lycium-playground-settings", openSettings);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(storageKey, JSON.stringify({ layout, ratio, panelSizes })); }, [layout, ratio, panelSizes, ready]);
  const config = playgroundConfig(project);
  const change = (patch: Partial<PlaygroundConfig>) => update(p => ({ ...p, playground: { ...playgroundConfig(p), ...patch } }));
  const resources = config.resources;
  const changeResources = (next: PlaygroundResource[]) => change({ resources: next });
  const addResource = (url: string, kind: PlaygroundResource["kind"]) => {
    const valid = safeResourceUrl(url);
    if (!valid) { setResourceError("Enter a valid HTTPS URL without credentials."); return; }
    if (resources.some(r => safeResourceUrl(r.url) === valid && r.kind === kind)) { setResourceError("This resource is already listed."); return; }
    changeResources([...resources, { id: crypto.randomUUID(), url: valid, kind, enabled: true }]);
    setResourceUrl(""); setResourceError("");
  };
  const moveResource = (index: number, direction: number) => {
    const next = [...resources]; const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]]; changeResources(next);
  };
  const resize = (event: React.PointerEvent<HTMLDivElement>) => {
    const parent = event.currentTarget.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const vertical = layout === "top";
    const percent = vertical ? (event.clientY - rect.top) / rect.height * 100 : (event.clientX - rect.left) / rect.width * 100;
    setRatio(Math.max(20, Math.min(80, layout === "right" ? 100 - percent : percent)));
  };
  const resizePanels = (index: number, delta: number) => setPanelSizes(old => {
    const total = old[index] + old[index + 1];
    const first = Math.max(0.25, Math.min(total - 0.25, old[index] + delta));
    return old.map((size, i) => i === index ? first : i === index + 1 ? total - first : size);
  });
  const panelDrag = React.useRef<{ coordinate: number; size: number } | null>(null);
  const resizePreview = (direction: number) => setRatio(value =>
    Math.max(20, Math.min(80, value + direction * (layout === "right" ? -2 : 2))));
  return <section className="cs-playground" aria-label="Playground">
    <header className="cs-playground-bar">
      <strong>Playground</strong>
      <label>Layout <select value={layout} onChange={e => { setLayout(e.target.value as Layout); setMaximized(null); }}>{layouts.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <button type="button" onClick={() => { setLayout("top"); setRatio(50); setPanelSizes([1, 1, 1]); setCollapsed([]); setMaximized(null); }} title="Reset layout" aria-label="Reset layout"><RotateCcw size={14} /></button>
      {!locked && <button type="button" onClick={() => setSettings(!settings)} aria-expanded={settings}><Settings size={14} /> Settings</button>}
      <button type="button" onClick={fullscreen} title="Fullscreen preview" aria-label="Fullscreen preview"><Maximize2 size={14} /></button>
    </header>
    {settings && !locked && <section className="cs-playground-settings" aria-label="Playground settings">
      <header><strong>Playground settings</strong><button type="button" onClick={() => setSettings(false)} aria-label="Close settings"><X size={15} /></button></header>
      <div className="cs-playground-fields">
        <label>HTML <select aria-label="HTML preprocessor" value={config.html} onChange={e => change({ html: e.target.value as PlaygroundConfig["html"] })}><option value="html">HTML</option><option value="markdown">Markdown</option><option value="pug">Pug</option></select></label>
        <label>CSS <select aria-label="CSS preprocessor" value={config.css} onChange={e => change({ css: e.target.value as PlaygroundConfig["css"] })}>{["css", "scss", "sass", "less", "stylus"].map(v => <option key={v}>{v}</option>)}</select></label>
        <label>JavaScript <select aria-label="JavaScript preprocessor" value={config.javascript} onChange={e => change({ javascript: e.target.value as PlaygroundConfig["javascript"] })}>{["javascript", "typescript", "jsx", "tsx", "coffee"].map(v => <option key={v}>{v}</option>)}</select></label>
        {(["title", "language", "htmlClass", "bodyClass"] as const).map(key => <label key={key}>{({ title: "Page title", language: "Language", htmlClass: "HTML classes", bodyClass: "Body classes" })[key]}<input value={config[key]} onChange={e => change({ [key]: e.target.value })} /></label>)}
        <label className="cs-wide">Head content<textarea value={config.head} onChange={e => change({ head: e.target.value })} /></label>
        <label><input type="checkbox" checked={config.viewport} onChange={e => change({ viewport: e.target.checked })} /> Viewport metadata</label>
      </div>
      <h3>CSS processing</h3>
      <div className="cs-playground-fields">
        <label>Reset <select aria-label="CSS reset" value={config.cssProcessing?.reset ?? "none"} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, reset: e.target.value as "none" | "normalize" | "reset" } })}>
          <option value="none">No reset</option><option value="normalize">Normalize.css</option><option value="reset">Minimal reset</option>
        </select></label>
        <label>Order <select value={config.cssProcessing?.order ?? "reset-first"} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, order: e.target.value as "reset-first" | "reset-last" } })}>
          <option value="reset-first">Reset before source</option><option value="reset-last">Reset after source</option>
        </select></label>
        <label><input type="checkbox" checked={config.cssProcessing?.prefixes ?? false} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, prefixes: e.target.checked } })} /> Browser prefixes</label>
        <label><input type="checkbox" checked={config.cssProcessing?.nesting ?? false} onChange={e => change({ cssProcessing: { ...config.cssProcessing!, nesting: e.target.checked } })} /> PostCSS nesting</label>
      </div>
      <h3>External resources</h3>
      <p>Scripts run only in the sandbox. External resources require network access.</p>
      {resources.map((resource, index) => <div className="cs-resource-row" key={resource.id}>
        <span className="cs-resource-state" role="status">{resource.enabled ? resourceStates[resource.id] ?? "Awaiting load result" : "Disabled"}</span>
        <small>{resourceVersion(resource.url) ? `Version ${resourceVersion(resource.url)}` : "Unpinned version"}</small>
        <input aria-label="Enable resource" type="checkbox" checked={resource.enabled} onChange={e => changeResources(resources.map(r => r.id === resource.id ? { ...r, enabled: e.target.checked } : r))} />
        <select aria-label="Resource type" value={resource.kind} onChange={e => changeResources(resources.map(r => r.id === resource.id ? { ...r, kind: e.target.value as PlaygroundResource["kind"] } : r))}>{["css", "script", "module", "asset"].map(v => <option key={v}>{v}</option>)}</select>
        <input aria-label="Resource URL" value={resource.url} onChange={e => changeResources(resources.map(r => r.id === resource.id ? { ...r, url: e.target.value } : r))} onBlur={() => { if (!safeResourceUrl(resource.url)) setResourceError("Resource URLs must use HTTPS without credentials."); }} />
        <button type="button" onClick={() => { void navigator.clipboard?.writeText(resource.url).catch(() => setResourceError("Clipboard unavailable.")); }} aria-label="Copy resource URL">Copy</button>
        <button type="button" onClick={() => moveResource(index, -1)} disabled={!index} aria-label="Move resource up">↑</button>
        <button type="button" onClick={() => moveResource(index, 1)} disabled={index === resources.length - 1} aria-label="Move resource down">↓</button>
        <button type="button" onClick={() => changeResources(resources.filter(r => r.id !== resource.id))} aria-label="Remove resource">×</button>
      </div>)}
      <form className="cs-resource-row" onSubmit={e => { e.preventDefault(); addResource(resourceUrl, resourceKind); }}>
        <select aria-label="New resource type" value={resourceKind} onChange={e => setResourceKind(e.target.value as PlaygroundResource["kind"])}>{["css", "script", "module", "asset"].map(v => <option key={v}>{v}</option>)}</select>
        <input type="url" required placeholder="https://…" aria-label="New resource URL" value={resourceUrl} onChange={e => setResourceUrl(e.target.value)} /><button type="submit">Add</button>
      </form>
      {resourceError && <p role="alert">{resourceError}</p>}
      <details><summary>Keyboard shortcuts</summary><p>Ctrl/Cmd+S saves · Ctrl/Cmd+Enter runs · Ctrl/Cmd+Shift+F formats · Ctrl/Cmd+F searches · Tab expands HTML and CSS abbreviations.</p></details>
      <details><summary>Library presets</summary><input placeholder="Search libraries" aria-label="Search libraries" value={libraryQuery} onChange={e => setLibraryQuery(e.target.value)} />
        {PLAYGROUND_LIBRARIES.filter(lib => lib.name.toLowerCase().includes(libraryQuery.toLowerCase())).map(lib => <button type="button" key={lib.name} onClick={() => addResource(lib.url, lib.kind)}>+ {lib.name} · {lib.license}</button>)}
      </details>
    </section>}
    <div className={`cs-playground-layout cs-layout-${layout}`} style={{ "--cs-ratio": `${ratio}%` } as React.CSSProperties}>
      {layout !== "preview" && <div className="cs-mobile-tabs" role="group" aria-label="Editor tabs">
        {(["html", "css", "js"] as const).map(lang => <button type="button" key={lang} aria-pressed={mobileEditor === lang} onClick={() => setMobileEditor(lang)}>{lang === "js" ? "JavaScript" : lang.toUpperCase()}</button>)}
      </div>}
      {layout !== "preview" && <div className={`cs-playground-editors ${maximized ? "has-max" : ""}`}>
        {(["html", "css", "js"] as const).map((lang, index) => {
          const files = project.files.filter(f => f.lang === lang && !f.content.startsWith("data:"));
          const file = files.find(f => f.id === selectedFiles[lang]) ?? files[0];
          const isCollapsed = collapsed.includes(lang);
          if (maximized && maximized !== lang) return null;
          const vertical = layout === "left" || layout === "right";
          return <React.Fragment key={lang}><section style={{ flexGrow: panelSizes[index] }} data-mobile-active={mobileEditor === lang} className={`cs-playground-editor ${isCollapsed ? "is-collapsed" : ""}`}>
            <header><button type="button" onClick={() => setCollapsed(old => old.includes(lang) ? old.filter(v => v !== lang) : [...old, lang])} aria-expanded={!isCollapsed}><ChevronDown size={13} />{lang === "js" ? "JavaScript" : lang.toUpperCase()}</button>
              <button type="button" aria-label={maximized === lang ? `Restore ${lang} editor` : `Maximize ${lang} editor`} onClick={() => { setMaximized(maximized === lang ? null : lang); setCollapsed(old => old.filter(v => v !== lang)); }}>{maximized === lang ? <Minimize2 size={13} /> : <Maximize2 size={13} />}</button>
            </header>
            {!isCollapsed && files.length > 1 && <select className="cs-simple-file-picker" aria-label={`Select ${lang} file`} value={file?.id ?? ""} onChange={event => setSelectedFiles(old => ({ ...old, [lang]: event.target.value }))}>
              {files.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>}
            {!isCollapsed && <div className="cs-playground-editor-body">{file ? renderEditor(file, `${project.id}:playground:${file.id}`, true) : !locked ? <button type="button" onClick={() => onAddFile(lang)}>Add {lang.toUpperCase()} file</button> : <p>No source file</p>}</div>}
          </section>{index < 2 && !maximized && !isCollapsed && !collapsed.includes(index === 0 ? "css" : "js") && <div className="cs-editor-divider" role="separator" tabIndex={0} aria-label={`Resize ${lang} editor`} aria-orientation={vertical ? "horizontal" : "vertical"}
            aria-valuemin={25} aria-valuemax={Math.round((panelSizes[index] + panelSizes[index + 1] - 0.25) * 100)}
            aria-valuenow={Math.round(panelSizes[index] * 100)} aria-valuetext={`${Math.round(panelSizes[index] * 100)} relative size`}
            onKeyDown={e => { const negative = vertical ? "ArrowUp" : "ArrowLeft"; const positive = vertical ? "ArrowDown" : "ArrowRight"; if (e.key === negative || e.key === positive) { e.preventDefault(); resizePanels(index, e.key === negative ? -0.15 : 0.15); } }}
            onPointerDown={e => { const rect = e.currentTarget.parentElement!.getBoundingClientRect(); panelDrag.current = { coordinate: vertical ? e.clientY : e.clientX, size: vertical ? rect.height : rect.width }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => { const drag = panelDrag.current; if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return; const coordinate = vertical ? e.clientY : e.clientX; resizePanels(index, (coordinate - drag.coordinate) / Math.max(1, drag.size) * 3); drag.coordinate = coordinate; }}
            onLostPointerCapture={() => { panelDrag.current = null; }} />}</React.Fragment>;
        })}
      </div>}
      {layout !== "preview" && layout !== "editors" && <div className="cs-playground-resizer" role="separator" aria-label="Resize editors and preview" tabIndex={0}
        aria-orientation={layout === "top" ? "horizontal" : "vertical"} aria-valuemin={20} aria-valuemax={80} aria-valuenow={Math.round(ratio)}
        aria-valuetext={`Editors ${Math.round(ratio)} percent`}
        onKeyDown={e => {
          const negative = layout === "top" ? "ArrowUp" : "ArrowLeft";
          const positive = layout === "top" ? "ArrowDown" : "ArrowRight";
          if (e.key === negative || e.key === positive) { e.preventDefault(); resizePreview(e.key === negative ? -1 : 1); }
          else if (e.key === "Home" || e.key === "End") { e.preventDefault(); setRatio(e.key === "Home" ? 20 : 80); }
        }}
        onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(e); }} />}
      {layout !== "editors" && <div className="cs-playground-results">
        {error && <div className="cs-playground-error" role="alert"><span>{error}</span><button type="button" onClick={() => setConsoleOpen(true)}>Console</button><button type="button" onClick={onDismissError} aria-label="Dismiss preview error">×</button></div>}
        <div className="cs-playground-preview">{preview}</div>
        <button type="button" className="cs-console-toggle" onClick={() => setConsoleOpen(!consoleOpen)} aria-expanded={consoleOpen}><ChevronDown size={13} /> Console</button>
        <div hidden={!consoleOpen}>{consolePanel}</div>
      </div>}
    </div>
  </section>;
}
