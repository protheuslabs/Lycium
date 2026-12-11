"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Copy, Monitor, Redo2, Smartphone, Tablet, Trash2, Undo2 } from "lucide-react";
import "./websiteStudio.css";
import { highlightCode } from "./codePlaygroundHelpers";
import {
  compilePageHtml,
  createStarterProject,
  makeNode,
  type NodeKind,
  type SiteNode,
  type WebsiteProject,
} from "./websiteStudioModel";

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

function duplicateNode(node: SiteNode): SiteNode {
  return { ...structuredClone(node), id: crypto.randomUUID(), children: node.children?.map(duplicateNode) };
}

export function WebsiteBuilderUtility() {
  const [project, setProject] = useState<WebsiteProject>(() => createStarterProject("acme"));
  const [history, setHistory] = useState<WebsiteProject[]>([]);
  const [future, setFuture] = useState<WebsiteProject[]>([]);
  const [activePageId, setActivePageId] = useState("home");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<"ai" | "layers" | "add">("ai");
  const [rightTab, setRightTab] = useState<"design" | "settings">("design");
  const [mode, setMode] = useState<"design" | "preview" | "code">("design");
  const [viewport, setViewport] = useState<"100%" | "768px" | "375px">("100%");
  const [aiPrompt, setAiPrompt] = useState("");
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.pages?.length) {
          setProject(parsed);
          setActivePageId(parsed.pages[0].id);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // ignore
    }
  }, [project]);

  const commitProject = (next: WebsiteProject) => {
    setHistory((h) => [...h.slice(-24), project]);
    setFuture([]);
    setProject(next);
  };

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
  const compiledHtml = useMemo(() => compilePageHtml(project, activePage), [project, activePage]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      if (event.key === "Escape") { setSelectedId(null); setInlineEditId(null); }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "d" && selectedNode) {
        event.preventDefault();
        const copy = duplicateNode(selectedNode);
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
  }, [activePage.id, project, selectedNode]);

  const addElement = (kind: NodeKind) => {
    const node = makeNode(kind);
    const targetParent = selectedNode && (selectedNode.kind === "section" || selectedNode.kind === "container" || selectedNode.kind === "grid") ? selectedNode.id : null;
    const nextNodes = targetParent
      ? updateNodeInTree(activePage.nodes, targetParent, (p) => ({ ...p, children: [...(p.children ?? []), node] }))
      : [...activePage.nodes, node];
    commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: nextNodes } : p)) });
    setSelectedId(node.id);
  };

  const exportSite = () => {
    const url = URL.createObjectURL(new Blob([compiledHtml], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = activePage.slug || "index.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderCanvasNode = (node: SiteNode): React.ReactNode => {
    const isSel = selectedId === node.id;
    const s = node.style;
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
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.stopPropagation();
          if (!dragNodeId || dragNodeId === node.id) return;
          const dragged = findNode(activePage.nodes, dragNodeId);
          if (!dragged) return;
          const without = removeNodeInTree(activePage.nodes, dragNodeId);
          const idx = without.findIndex((n) => n.id === node.id);
          if (idx >= 0) {
            const next = [...without];
            next.splice(idx, 0, dragged);
            commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: next } : p)) });
          }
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
          <button type="button" title="Duplicate (⌘/Ctrl+D)" onClick={() => { const copy = duplicateNode(node); commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: insertAfterNode(p.nodes, node.id, copy) } : p) }); setSelectedId(copy.id); }}><Copy size={13} /></button>
          <button type="button" title="Delete (Backspace)" onClick={() => { commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: removeNodeInTree(p.nodes, node.id) } : p) }); setSelectedId(null); }}><Trash2 size={13} /></button>
        </div>}
        {content}
      </div>
    );

    if (node.kind === "section") return wrap(<section style={inlineStyle}>{renderNodeList(node.children ?? [])}</section>);
    if (node.kind === "container") return wrap(<div style={inlineStyle}>{renderNodeList(node.children ?? [])}</div>);
    if (node.kind === "grid") {
      const cols = viewport === "375px" ? (node.mobileStyle?.columns ?? 1) : (s.columns ?? 2);
      return wrap(<div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: "16px", ...inlineStyle }}>{renderNodeList(node.children ?? [])}</div>);
    }
    if (node.kind === "heading") return wrap(editableText("h1"));
    if (node.kind === "paragraph") return wrap(editableText("p"));
    if (node.kind === "button") return wrap(editableText("span"));
    if (node.kind === "image") return wrap(<img src={node.src} alt="" style={{ maxWidth: "100%", height: "auto", ...inlineStyle }} />);
    return wrap(<hr style={{ border: "none", borderTop: "1px solid #e2e2e5", margin: "16px 0" }} />);
  };

  const renderNodeList = (nodes: SiteNode[]) => nodes.map((node, index) => (
    <React.Fragment key={node.id}>
      {renderCanvasNode(node)}
      <button type="button" className="ws-insert-point" aria-label={`Insert element after ${node.kind}`} onClick={(e) => { e.stopPropagation(); const kind = window.prompt("Add element: heading, paragraph, button, image, section, container, grid, divider", "paragraph") as NodeKind | null; if (!kind || !["section", "container", "grid", "heading", "paragraph", "button", "image", "divider"].includes(kind)) return; const inserted = makeNode(kind); commitProject({ ...project, pages: project.pages.map((p) => p.id === activePage.id ? { ...p, nodes: insertAfterNode(p.nodes, node.id, inserted) } : p) }); setSelectedId(inserted.id); }}>+</button>
      {index === nodes.length - 1 && null}
    </React.Fragment>
  ));

  return (
    <div className="ws-studio">
      <div className="ws-topbar">
        <div className="ws-group">
          <select
            value={project.name}
            onChange={(e) => {
              const tpl = e.target.value as "acme" | "blank" | "saas";
              const next = createStarterProject(tpl);
              commitProject(next);
              setActivePageId(next.pages[0].id);
              setSelectedId(null);
            }}
            className="ws-btn"
          >
            <option value="Acme Studio">Acme Studio</option>
            <option value="blank">New Blank Site</option>
            <option value="saas">New SaaS Template</option>
          </select>
          <select value={activePage.id} onChange={(e) => { setActivePageId(e.target.value); setSelectedId(null); }} className="ws-btn">
            {project.pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button
            type="button"
            onClick={() => {
              const name = window.prompt("New page name:", `Page ${project.pages.length + 1}`);
              if (!name?.trim()) return;
              const slug = `${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
              const page = { id: crypto.randomUUID(), name: name.trim(), slug, nodes: [makeNode("section", { children: [makeNode("heading", { text: name.trim() })] })] };
              commitProject({ ...project, pages: [...project.pages, page] });
              setActivePageId(page.id);
            }}
            className="ws-btn"
          >
            + Page
          </button>
        </div>

        <div className="ws-group">
          <button type="button" onClick={() => setViewport("100%")} className={`ws-btn ${viewport === "100%" ? "is-active" : ""}`} title="Desktop"><Monitor size={13} /></button>
          <button type="button" onClick={() => setViewport("768px")} className={`ws-btn ${viewport === "768px" ? "is-active" : ""}`} title="Tablet"><Tablet size={13} /></button>
          <button type="button" onClick={() => setViewport("375px")} className={`ws-btn ${viewport === "375px" ? "is-active" : ""}`} title="Mobile"><Smartphone size={13} /></button>
          {(["design", "preview", "code"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`ws-btn ${mode === m ? "is-active" : ""}`} style={{ textTransform: "capitalize" }}>{m}</button>
          ))}
        </div>

        <div className="ws-group">
          <button type="button" onClick={undo} disabled={history.length === 0} className="ws-btn" title="Undo"><Undo2 size={13} /></button>
          <button type="button" onClick={redo} disabled={future.length === 0} className="ws-btn" title="Redo"><Redo2 size={13} /></button>
          <button type="button" onClick={exportSite} className="ws-btn is-primary">Export site</button>
        </div>
      </div>

      <div className="ws-workspace">
        <aside className="ws-sidebar">
          <div className="ws-tabs">
            {(["ai", "layers", "add"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setLeftTab(t)} className={`ws-tab ${leftTab === t ? "is-active" : ""}`}>
                {t === "ai" ? "AI Assistant" : t === "layers" ? "Layers" : "Add"}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, overflow: "auto", padding: "12px", fontSize: "12px" }}>
            {leftTab === "ai" && (
              <div className="ws-assistant">
                <header className="ws-assistant-header"><strong>Assistant</strong><button type="button" title="New conversation" onClick={() => setAiPrompt("")}>＋</button></header>
                <div className="ws-assistant-history">
                  <div className="ws-assistant-empty">
                    <span aria-hidden="true">✳</span>
                    <strong>What are we building?</strong>
                    <p>Create pages, refine layouts, and shape your site through conversation.</p>
                    <button type="button" className="ws-btn" onClick={() => window.dispatchEvent(new Event("lycium:open-ai-connections"))}>Connect an AI provider</button>
                  </div>
                </div>
                <div className="ws-assistant-composer">
                  <div className="ws-context-chip">Current page · {activePage.name}</div>
                  <textarea rows={3} value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="Describe what you would like to change..." aria-label="Message Website Studio assistant" />
                  <div className="ws-composer-actions"><span>Build · Select model</span><button type="button" disabled title="Connect a supported AI provider in Lycium Settings first">↑</button></div>
                </div>
                <button type="button" className="ws-connection-status" onClick={() => window.dispatchEvent(new Event("lycium:open-ai-connections"))}><span />Assistant generation is not connected yet <span className="ws-connection-action">Manage connections</span></button>
              </div>
            )}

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
          {mode === "design" && (
            <div className="ws-canvas-scroll" onClick={() => setSelectedId(null)}>
              <div className="ws-site-frame" style={{ width: viewport, fontFamily: project.tokens.font, background: project.tokens.bg, color: project.tokens.text }}>
                <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 32px", borderBottom: "1px solid #e2e2e5", background: "#ffffff" }}>
                  <strong>{project.name}</strong>
                  <nav style={{ display: "flex", gap: "16px", fontSize: "14px" }}>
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

          {mode === "code" && (
            <pre
              style={{ flex: 1, margin: 0, padding: "16px", overflow: "auto", fontFamily: "ui-monospace, monospace", fontSize: "12px", color: "#e5e5e5", whiteSpace: "pre-wrap" }}
              dangerouslySetInnerHTML={{ __html: highlightCode(compiledHtml, "html") }}
            />
          )}
        </div>

        <aside className="ws-inspector">
          <div className="ws-tabs" style={{ padding: 0 }}>
            <button type="button" onClick={() => setRightTab("design")} className={`ws-tab ${rightTab === "design" ? "is-active" : ""}`}>Design</button>
            <button type="button" onClick={() => setRightTab("settings")} className={`ws-tab ${rightTab === "settings" ? "is-active" : ""}`}>Settings</button>
          </div>

          {rightTab === "design" && selectedNode ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12px" }}>
              <strong style={{ textTransform: "capitalize" }}>{selectedNode.kind}</strong>
              {selectedNode.text !== undefined && (
                <label>Text<textarea rows={2} value={selectedNode.text} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, text: e.target.value })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "6px" }} /></label>
              )}
              {selectedNode.kind === "image" && (
                <label>Image URL<input type="url" value={selectedNode.src ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, src: e.target.value })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              )}
              {selectedNode.kind === "button" && (
                <label>Link Href<input type="text" value={selectedNode.href ?? ""} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, href: e.target.value })) } : p)) })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "4px 6px" }} /></label>
              )}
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
              <label>Text Color<input type="color" value={selectedNode.style.color ?? "#171717"} onChange={(e) => commitProject({ ...project, pages: project.pages.map((p) => (p.id === activePage.id ? { ...p, nodes: updateNodeInTree(p.nodes, selectedNode.id, (n) => ({ ...n, style: { ...n.style, color: e.target.value } })) } : p)) })} style={{ display: "block", marginTop: "4px" }} /></label>
            </div>
          ) : rightTab === "design" ? (
            <p style={{ fontSize: "12px", color: "#737373" }}>Select an element on the canvas to inspect its properties.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12px" }}>
              <div className="ws-settings-note">AI connections are managed centrally so credentials can be reused across Lycium applications.</div>
              <button type="button" className="ws-btn" onClick={() => window.dispatchEvent(new Event("lycium:open-ai-connections"))}>Manage AI connections</button>
              <label>Project Instructions<textarea rows={3} value={project.aiInstructions} onChange={(e) => commitProject({ ...project, aiInstructions: e.target.value })} style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #303030", borderRadius: "4px", padding: "6px" }} /></label>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
