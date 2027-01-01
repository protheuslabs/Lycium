"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Download, Monitor, Redo2, Smartphone, Tablet, Trash2, Undo2, Upload } from "lucide-react";
import "./websiteStudio.css";
import {
  compileWebsiteArchive,
  compilePageHtml,
  createStarterProject,
  createUniquePageSlug,
  duplicateWebsiteNode,
  duplicateWebsitePage,
  resolveWebsiteNodeStyle,
  makeNode,
  moveWebsiteNode,
  parseWebsiteProject,
  serializeWebsiteProject,
  type NodeKind,
  type SiteNode,
  type WebsiteProject,
} from "./websiteStudioModel";
import { listWebsiteProjects, saveWebsiteProject } from "./websiteStudioStorage";

const STORAGE_KEY = "lycium_website_studio_v1";

function findNode(nodes: SiteNode[], id: string): SiteNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children) {
      const found = findNode(n.children, id);
      if (found) return found;
    }
  }
  return null;
}

function updateNodeInTree(nodes: SiteNode[], id: string, updater: (n: SiteNode) => SiteNode): SiteNode[] {
  return nodes.map((n) => {
    if (n.id === id) return updater(n);
    if (n.children) return { ...n, children: updateNodeInTree(n.children, id, updater) };
    return n;
  });
}

function removeNodeInTree(nodes: SiteNode[], id: string): SiteNode[] {
  return nodes.filter((n) => n.id !== id).map((n) => (n.children ? { ...n, children: removeNodeInTree(n.children, id) } : n));
}

function insertAfterNode(nodes: SiteNode[], id: string, inserted: SiteNode): SiteNode[] {
  const result: SiteNode[] = [];
  for (const node of nodes) {
    result.push(node);
    if (node.id === id) result.push(inserted);
    else if (node.children) result[result.length - 1] = { ...node, children: insertAfterNode(node.children, id, inserted) };
  }
  return result;
}

export function WebsiteBuilderUtility() {
  const [project, setProject] = useState<WebsiteProject>(() => createStarterProject("acme"));
  const [storageReady, setStorageReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState<"opening" | "saved" | "saving" | "error">("opening");
  const [storageError, setStorageError] = useState("");
  const [history, setHistory] = useState<WebsiteProject[]>([]);
  const [future, setFuture] = useState<WebsiteProject[]>([]);
  const [activePageId, setActivePageId] = useState("home");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<"layers" | "add">("layers");
  const [rightTab, setRightTab] = useState<"design" | "settings">("design");
  const [mode, setMode] = useState<"design" | "preview">("design");
  const [viewport, setViewport] = useState<"100%" | "768px" | "375px">("100%");
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [insertAfterId, setInsertAfterId] = useState<string | null>(null);
  const [transferMessage, setTransferMessage] = useState("");
  const importInputRef = React.useRef<HTMLInputElement>(null);
  const saveRevisionRef = React.useRef(0);
  const saveQueueRef = React.useRef<Promise<void>>(Promise.resolve());
  const saveTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    let disposed = false;
    try {
      void (async () => {
        try {
          const saved = await listWebsiteProjects();
          if (disposed) return;
          if (saved[0]) {
            setProject(saved[0]);
            setActivePageId(saved[0].pages[0]!.id);
          } else {
            const legacy = localStorage.getItem(STORAGE_KEY);
            if (legacy) {
              const legacyValue = JSON.parse(legacy) as Partial<WebsiteProject>;
              const inferredTemplate = legacyValue.template ?? (legacyValue.name === "Blank Site" ? "blank" : legacyValue.name === "SaaS Launch" ? "saas" : "acme");
              const parsed = parseWebsiteProject({ ...legacyValue, template: inferredTemplate });
              await saveWebsiteProject(parsed);
              if (disposed) return;
              localStorage.removeItem(STORAGE_KEY);
              setProject(parsed);
              setActivePageId(parsed.pages[0]!.id);
            }
          }
          if (!disposed) {
            setStorageStatus("saved");
            setStorageReady(true);
          }
        } catch (error) {
          if (!disposed) {
            setStorageError(error instanceof Error ? error.message : "Could not open saved Website Studio projects.");
            setStorageStatus("error");
          }
        }
      })();
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not open saved Website Studio projects.");
      setStorageStatus("error");
    }
    return () => { disposed = true; };
  }, []);

  useEffect(() => {
    if (!storageReady || storageError) return;
    const revision = ++saveRevisionRef.current;
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    setStorageStatus("saving");
    saveTimerRef.current = window.setTimeout(() => {
      saveQueueRef.current = saveQueueRef.current.then(async () => {
        await saveWebsiteProject(project);
        if (revision !== saveRevisionRef.current) return;
        setStorageStatus("saved");
      }).catch((error: unknown) => {
        if (revision !== saveRevisionRef.current) return;
        setStorageError(error instanceof Error ? error.message : "Could not save this Website Studio project.");
        setStorageStatus("error");
      });
    }, 250);
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, [project, storageReady, storageError]);

  const commitProject = useCallback((next: WebsiteProject) => {
    setHistory((h) => [...h.slice(-24), project]);
    setFuture([]);
    setProject(next);
  }, [project]);

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture((f) => [project, ...f]);
    setHistory((h) => h.slice(0, -1));
    setProject(prev);
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory((h) => [...h, project]);
    setFuture((f) => f.slice(1));
    setProject(next);
  };

  const activePage = project.pages.find((p) => p.id === activePageId) ?? project.pages[0];
  const selectedNode = selectedId ? findNode(activePage.nodes, selectedId) : null;
  useEffect(() => { setInsertAfterId(null); setInlineEditId(null); setSelectedId(null); }, [activePage.id]);
  const compiledHtml = useMemo(() => compilePageHtml(project, activePage), [project, activePage]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      if (event.key === "Escape") { setSelectedId(null); setInlineEditId(null); setInsertAfterId(null); }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "d" && selectedNode) {
        event.preventDefault();
        const copy = duplicateWebsiteNode(selectedNode);
        commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: insertAfterNode(p.nodes, selectedNode.id, copy) } : p) });
        setSelectedId(copy.id);
      }
      if ((event.key === "Backspace" || event.key === "Delete") && selectedNode) {
        event.preventDefault();
        commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: removeNodeInTree(p.nodes, selectedNode.id) } : p) });
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePage.id, project, selectedNode, commitProject]);

  const addElement = (kind: NodeKind) => {
    const node = makeNode(kind);
    const targetParent = selectedNode && (selectedNode.kind === "section" || selectedNode.kind === "container" || selectedNode.kind === "grid") ? selectedNode.id : null;
    const nextNodes = insertAfterId && findNode(activePage.nodes, insertAfterId)
      ? insertAfterNode(activePage.nodes, insertAfterId, node)
      : targetParent
      ? updateNodeInTree(activePage.nodes, targetParent, (p) => ({ ...p, children: [...(p.children ?? []), node] }))
      : [...activePage.nodes, node];
    commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: nextNodes } : p)) });
    setSelectedId(node.id);
    setInsertAfterId(null);
  };

  const download = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const exportSite = () => {
    const filename = project.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "website";
    const archive = compileWebsiteArchive(project);
    download(new Blob([archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength) as ArrayBuffer], { type: "application/zip" }), `${filename}.zip`);
    setTransferMessage(`Exported ${project.pages.length} pages and the editable project.`);
  };

  const exportProject = () => {
    const filename = project.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "website";
    download(new Blob([serializeWebsiteProject(project)], { type: "application/json" }), `${filename}.lycium-website.json`);
    setTransferMessage("Exported the editable Website Studio project.");
  };

  const importProject = async (file: File) => {
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Project file must be 5 MB or smaller.");
      const parsed = parseWebsiteProject(JSON.parse(await file.text()));
      if (storageError) throw new Error(storageError);
      commitProject(parsed);
      setActivePageId(parsed.pages[0]!.id);
      setSelectedId(null);
      setTransferMessage(`Imported “${parsed.name}” with ${parsed.pages.length} pages.`);
    } catch (error) {
      setTransferMessage(error instanceof Error ? error.message : "Could not import this project file.");
    }
  };

  const renderCanvasNode = (node: SiteNode): React.ReactNode => {
    const isSel = selectedId === node.id;
    const s = resolveWebsiteNodeStyle(node, viewport === "375px");
    const inlineStyle: React.CSSProperties = {
      fontSize: s.fontSize,
      fontWeight: s.fontWeight as React.CSSProperties["fontWeight"],
      color: s.color,
      background: s.background,
      padding: s.padding,
      textAlign: s.textAlign,
      borderRadius: s.borderRadius,
      width: s.width,
      minHeight: s.minHeight,
    };

    const saveInlineText = (element: HTMLElement) => {
      const text = element.innerText;
      commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, node.id, (n) => ({ ...n, text })) } : p) });
      setInlineEditId(null);
    };
    const editableText = (tag: "h1" | "p" | "span") => React.createElement(tag, {
      style: { margin: tag === "p" || tag === "h1" ? "0 0 12px" : undefined, lineHeight: tag === "p" ? 1.6 : undefined, display: tag === "span" ? "inline-block" : undefined, ...inlineStyle },
      contentEditable: inlineEditId === node.id,
      suppressContentEditableWarning: true,
      onDoubleClick: (e: React.MouseEvent) => { e.stopPropagation(); setSelectedId(node.id); setInlineEditId(node.id); },
      onBlur: (e: React.FocusEvent<HTMLElement>) => saveInlineText(e.currentTarget),
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.blur(); },
    }, node.text);
    const wrap = (content: React.ReactNode) => (
      <div
        key={node.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          setDragNodeId(node.id);
        }}
        onDragEnd={() => setDragNodeId(null)}
        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
        onDrop={(e) => {
          e.stopPropagation();
          if (!dragNodeId || dragNodeId === node.id) return;
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const fraction = (e.clientY - rect.top) / Math.max(rect.height, 1);
          const container = ["section", "container", "grid"].includes(node.kind);
          const position = container && fraction > 0.25 && fraction < 0.75 ? "inside" : fraction < 0.5 ? "before" : "after";
          const next = moveWebsiteNode(activePage.nodes, dragNodeId, node.id, position);
          if (next !== activePage.nodes) commitProject({ ...project, pages: project.pages.map(p => p.id === activePage.id ? { ...p, nodes: next } : p) });
          setDragNodeId(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedId(node.id);
        }}
        className={`ws-node-wrap ${isSel ? "is-selected" : ""}`}
      >
        {isSel && <div className="ws-node-toolbar" onClick={(e) => e.stopPropagation()}>
          <span>{node.kind}</span>
          <button type="button" title="Duplicate (⌘/Ctrl+D)" onClick={() => { const copy = duplicateWebsiteNode(node); commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: insertAfterNode(p.nodes, node.id, copy) } : p) }); setSelectedId(copy.id); }}><Copy size={13} /></button>
          <button type="button" title="Delete (Backspace)" onClick={() => { commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: removeNodeInTree(p.nodes, node.id) } : p) }); setSelectedId(null); }}><Trash2 size={13} /></button>
        </div>}
        {content}
        <button type="button" className="ws-insert-point" aria-label={`Insert an element after ${node.kind}`} title="Insert element here" onClick={(e) => { e.stopPropagation(); setInsertAfterId(node.id); setSelectedId(node.id); setLeftTab("add"); }}>
          +
        </button>
      </div>
    );

    if (node.kind === "section") return wrap(<section style={inlineStyle}>{renderNodeList(node.children ?? [])}</section>);
    if (node.kind === "container") return wrap(<div style={inlineStyle}>{renderNodeList(node.children ?? [])}</div>);
    if (node.kind === "grid") {
      const cols = s.columns ?? 2;
      return wrap(<div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: "16px", ...inlineStyle }}>{renderNodeList(node.children ?? [])}</div>);
    }
    if (node.kind === "heading") return wrap(editableText("h1"));
    if (node.kind === "paragraph") return wrap(editableText("p"));
    if (node.kind === "button") return wrap(editableText("span"));
    if (node.kind === "image") return wrap(<img src={node.src} alt="" style={{ maxWidth: "100%", height: "auto", ...inlineStyle }} />);
    return wrap(<hr style={{ border: "none", borderTop: "1px solid #e2e2e5", margin: "16px 0" }} />);
  };

  const moveSelectedNode = (target: string) => {
    if (!selectedId) return;
    const next = moveWebsiteNode(activePage.nodes, selectedId, target === "root" ? null : target, target === "root" ? "root" : "inside");
    if (next !== activePage.nodes) commitProject({ ...project, pages: project.pages.map(p => p.id === activePage.id ? { ...p, nodes: next } : p) });
  };
  const containers = (nodes: SiteNode[], parent = ""): Array<{ id: string; label: string }> => nodes.flatMap(n => {
    if (n.id === selectedId) return [];
    const label = parent ? `${parent} / ${n.kind}` : n.kind;
    return [...(["section", "container", "grid"].includes(n.kind) ? [{ id: n.id, label: `${label} · ${n.id.slice(0, 6)}` }] : []), ...containers(n.children ?? [], label)];
  });

  const renderNodeList = (nodes: SiteNode[]) => nodes.map(renderCanvasNode);

  return (
    <div className="ws-studio" aria-busy={!storageReady} data-ready={storageReady}>
      <div className="ws-topbar">
        <div className="ws-group">
          <select
            aria-label="Website template"
            value={project.template}
            onChange={(e) => {
              const tpl = e.target.value as "acme" | "blank" | "saas";
              const next = createStarterProject(tpl);
              commitProject(next);
              setActivePageId(next.pages[0].id);
              setSelectedId(null);
            }}
            className="ws-btn"
          >
            <option value="acme">Acme Studio</option>
            <option value="blank">New Blank Site</option>
            <option value="saas">New SaaS Template</option>
          </select>
          <select aria-label="Current page" value={activePage.id} onChange={(e) => { setActivePageId(e.target.value); setSelectedId(null); }} className="ws-btn">
            {project.pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" className="ws-btn" onClick={() => {
            const name = window.prompt("Rename page:", activePage.name)?.trim();
            if (!name || name === activePage.name) return;
            if (name.length > 120) { setTransferMessage("Page name must be 120 characters or fewer."); return; }
            commitProject({ ...project, pages: project.pages.map(p => p.id === activePage.id ? { ...p, name } : p) });
          }}>Rename page</button>
          <button
            type="button"
            onClick={() => {
              const name = window.prompt("New page name:", `Page ${project.pages.length + 1}`);
              if (!name?.trim()) return;
              const slug = createUniquePageSlug(name, project.pages);
              const page = { id: crypto.randomUUID(), name: name.trim(), slug, nodes: [makeNode("section", { children: [makeNode("heading", { text: name.trim() })] })] };
              commitProject({ ...project, pages: [...project.pages, page] });
              setActivePageId(page.id);
            }}
            className="ws-btn"
            disabled={project.pages.length >= 50}
            title={project.pages.length >= 50 ? "A site can contain up to 50 pages" : "Add a page"}
          >
            + Page
          </button>
          <button type="button" className="ws-btn" disabled={project.pages.length >= 50} onClick={() => {
            try {
              const next = duplicateWebsitePage(project, activePage.id);
              commitProject(next);
              setActivePageId(next.pages.at(-1)!.id);
              setTransferMessage("Duplicated page with its own export path.");
            } catch (cause) { setTransferMessage(cause instanceof Error ? cause.message : "Could not duplicate page."); }
          }}>Duplicate page</button>
        </div>

        <div className="ws-group">
          <button type="button" onClick={() => setViewport("100%")} className={`ws-btn ${viewport === "100%" ? "is-active" : ""}`} title="Desktop"><Monitor size={13} /></button>
          <button type="button" onClick={() => setViewport("768px")} className={`ws-btn ${viewport === "768px" ? "is-active" : ""}`} title="Tablet"><Tablet size={13} /></button>
          <button type="button" onClick={() => setViewport("375px")} className={`ws-btn ${viewport === "375px" ? "is-active" : ""}`} title="Mobile"><Smartphone size={13} /></button>
          {(["design", "preview"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`ws-btn ${mode === m ? "is-active" : ""}`}>{m === "design" ? "Visual editing" : "Preview"}</button>
          ))}
        </div>

        <div className="ws-group">
          <button type="button" onClick={undo} disabled={history.length === 0} className="ws-btn" title="Undo"><Undo2 size={13} /></button>
          <button type="button" onClick={redo} disabled={future.length === 0} className="ws-btn" title="Redo"><Redo2 size={13} /></button>
          <button type="button" onClick={() => importInputRef.current?.click()} className="ws-btn"><Upload size={13} /> Import project</button>
          <input ref={importInputRef} type="file" accept="application/json,.json" aria-label="Import Website Studio project" hidden onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void importProject(file); event.currentTarget.value = ""; }} />
          <button type="button" onClick={exportProject} className="ws-btn"><Download size={13} /> Export project</button>
          <button type="button" onClick={exportSite} className="ws-btn is-primary"><Download size={13} /> Export site</button>
        </div>
      </div>
      <div className={`ws-storage-status is-${storageStatus}`} role="status" aria-live="polite">
        {storageError || (storageStatus === "opening" ? "Opening saved project…" : storageStatus === "saving" ? "Saving project…" : "Project saved")}
      </div>
      <div className="ws-transfer-status" role="status" aria-live="polite">{transferMessage}</div>

      <div className="ws-workspace">
        <aside className="ws-sidebar">
          <div className="ws-tabs">
            {(["layers", "add"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setLeftTab(t)} className={`ws-tab ${leftTab === t ? "is-active" : ""}`}>
                {t === "layers" ? "Layers" : "Add"}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, overflow: "auto", padding: "12px", fontSize: "12px" }}>
            {leftTab === "layers" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                {activePage.nodes.map((n) => (
                  <div key={n.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 6px", borderRadius: "4px", background: selectedId === n.id ? "#222222" : "transparent" }}>
                    <button type="button" onClick={() => setSelectedId(n.id)} style={{ background: "transparent", border: "none", color: "#e5e5e5", fontSize: "12px", cursor: "pointer", textAlign: "left" }}>
                      {n.kind} {n.text ? `· ${n.text.slice(0, 14)}` : ""}
                    </button>
                    <button type="button" onClick={() => { commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: removeNodeInTree(p.nodes, n.id) } : p)) }); if (selectedId === n.id) setSelectedId(null); }} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer" }}>×</button>
                  </div>
                ))}
              </div>
            )}

            {leftTab === "add" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                {(["section", "container", "grid", "heading", "paragraph", "button", "image", "divider"] as const).map((k) => (
                  <button key={k} type="button" onClick={() => addElement(k)} className="ws-btn" style={{ textTransform: "capitalize" }}>+ {k}</button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <div className="ws-canvas-area">
          {mode !== "preview" && (
            <div className="ws-canvas-scroll" onClick={() => setSelectedId(null)}>
              <div className="ws-site-frame" onDragOver={e => e.preventDefault()} onDrop={e => {
                e.preventDefault();
                if (!dragNodeId) return;
                const next = moveWebsiteNode(activePage.nodes, dragNodeId, null, "root");
                if (next !== activePage.nodes) commitProject({ ...project, pages: project.pages.map(p => p.id === activePage.id ? { ...p, nodes: next } : p) });
                setDragNodeId(null);
              }} style={{ width: viewport, fontFamily: project.tokens.font, background: project.tokens.bg, color: project.tokens.text, "--site-primary": project.tokens.primary } as React.CSSProperties}>
                <header className="ws-site-header">
                  <strong>{project.name}</strong>
                  <nav>
                    {project.pages.map((p) => (
                      <button key={p.id} type="button" onClick={(e) => { e.stopPropagation(); setActivePageId(p.id); }} style={{ background: "transparent", border: "none", cursor: "pointer", fontWeight: p.id === activePage.id ? 700 : 400 }}>
                        {p.name}
                      </button>
                    ))}
                  </nav>
                </header>
                {renderNodeList(activePage.nodes)}
              </div>
            </div>
          )}

          {mode === "preview" && (
            <div className="ws-canvas-scroll">
              <iframe title="Website Studio Preview" sandbox="allow-scripts" srcDoc={compiledHtml} style={{ width: viewport, height: "100%", border: "none", background: "#fff" }} />
            </div>
          )}

        </div>

        <aside className="ws-inspector">
          <div className="ws-tabs" style={{ padding: 0 }}>
            <button type="button" aria-pressed={rightTab === "design"} onClick={() => setRightTab("design")} className={`ws-tab ${rightTab === "design" ? "is-active" : ""}`}>Design</button>
            <button type="button" aria-pressed={rightTab === "settings"} onClick={() => setRightTab("settings")} className={`ws-tab ${rightTab === "settings" ? "is-active" : ""}`}>Settings</button>
          </div>

          {rightTab === "design" && selectedNode ? (
            <div className="ws-inspector-fields" style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12px" }}>
              <strong style={{ textTransform: "capitalize" }}>{selectedNode.kind}</strong>
              <label>Move into<select aria-label="Move into container" value="" onChange={e => moveSelectedNode(e.target.value)}>
                <option value="" disabled>Choose destination</option><option value="root">Page root</option>
                {containers(activePage.nodes).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select></label>
              {selectedNode.text !== undefined && (
                <label>Text<textarea rows={2} value={selectedNode.text} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, text: e.target.value })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "6px" }} /></label>
              )}
              {selectedNode.kind === "image" && (
                <label>Image URL<input type="url" value={selectedNode.src ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, src: e.target.value })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              )}
              {selectedNode.kind === "button" && (
                <label>Link Href<input type="text" value={selectedNode.href ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, href: e.target.value })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              )}
              <details><summary>Mobile overrides</summary>
                <label>Width<input value={selectedNode.mobileStyle?.width ?? ""} placeholder="Inherit" onChange={e => commitProject({ ...project, pages: project.pages.map(p => p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, n => ({ ...n, mobileStyle: { ...n.mobileStyle, width: e.target.value } })) } : p) })}/></label>
                <label>Padding<input value={selectedNode.mobileStyle?.padding ?? ""} placeholder="Inherit" onChange={e => commitProject({ ...project, pages: project.pages.map(p => p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, n => ({ ...n, mobileStyle: { ...n.mobileStyle, padding: e.target.value } })) } : p) })}/></label>
                {selectedNode.kind === "grid" && <label>Columns<input type="number" min={1} max={6} value={selectedNode.mobileStyle?.columns ?? 1} onChange={e => commitProject({ ...project, pages: project.pages.map(p => p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, n => ({ ...n, mobileStyle: { ...n.mobileStyle, columns: Math.max(1, Math.min(6, Number(e.target.value) || 1)) } })) } : p) })}/></label>}
              </details>
              {selectedNode.kind === "grid" && (
                <label>Columns<input type="number" min={1} max={6} value={selectedNode.style.columns ?? 2} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, columns: Number(e.target.value) || 2 } })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                <label>Font Size<input type="text" value={selectedNode.style.fontSize ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, fontSize: e.target.value } })) } : p)) })} placeholder="32px" style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
                <label>Weight<select value={selectedNode.style.fontWeight ?? "400"} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, fontWeight: e.target.value } })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px" }}><option value="400">400</option><option value="500">500</option><option value="600">600</option><option value="700">700</option><option value="800">800</option></select></label>
              </div>
              <label>Align<select value={selectedNode.style.textAlign ?? "left"} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, textAlign: e.target.value as "left" | "center" | "right" } })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px" }}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                <label>Width<input type="text" value={selectedNode.style.width ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, width: e.target.value } })) } : p)) })} placeholder="auto" style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
                <label>Min Height<input type="text" value={selectedNode.style.minHeight ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, minHeight: e.target.value } })) } : p)) })} placeholder="auto" style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              </div>
              <label>Padding<input type="text" value={selectedNode.style.padding ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, padding: e.target.value } })) } : p)) })} placeholder="24px 16px" style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              <label>Background (Color or CSS Gradient)<input type="text" value={selectedNode.style.background ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, background: e.target.value } })) } : p)) })} placeholder="#ffffff or linear-gradient(...)" style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              <label className="ws-color-field">Text Color<input type="color" value={selectedNode.style.color ?? "#171717"} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, color: e.target.value } })) } : p)) })} /></label>
            </div>
          ) : rightTab === "design" ? (
            <p style={{ fontSize: "12px", color: "#737373" }}>Select an element on the canvas to inspect its properties.</p>
          ) : (
            <div className="ws-inspector-fields" style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12px" }}>
              <strong>Site settings</strong>
              <label>Site name<input value={project.name} onChange={(e) => commitProject({ ...project, name: e.target.value })} /></label>
              <label className="ws-color-field">Primary color<input type="color" value={project.tokens.primary} onChange={(e) => commitProject({ ...project, tokens: { ...project.tokens, primary: e.target.value } })} /></label>
              <label className="ws-color-field">Page background<input type="color" value={project.tokens.bg} onChange={(e) => commitProject({ ...project, tokens: { ...project.tokens, bg: e.target.value } })} /></label>
              <label className="ws-color-field">Text color<input type="color" value={project.tokens.text} onChange={(e) => commitProject({ ...project, tokens: { ...project.tokens, text: e.target.value } })} /></label>
              <label>Font stack<input value={project.tokens.font} onChange={(e) => commitProject({ ...project, tokens: { ...project.tokens, font: e.target.value } })} /></label>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
