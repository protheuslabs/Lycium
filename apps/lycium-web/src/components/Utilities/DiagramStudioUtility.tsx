"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, SetStateAction } from "react";
import { Background, BackgroundVariant, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow } from "@xyflow/react";
import type { Edge, Node, NodeProps, OnConnect, OnEdgesChange, OnNodesChange } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Download, FileCode2, FileUp, LayoutDashboard, Plus, Trash2, Undo2 } from "lucide-react";
import { addDiagramNode, arrangeDiagram, connectDiagramNodes, createDiagramDocument, exportDiagramMermaid, parseDiagramDocument, removeDiagramNode, sanitizeDiagramFilename } from "./diagramStudioModel";
import type { DiagramDocument, DiagramKind, DiagramNode, FlowNodeKind } from "./diagramStudioModel";
import { deleteDiagramDocument, listDiagramDocuments, saveDiagramDocument } from "./diagramStudioStorage";
import "./diagramWorkspace.css";

interface GraphNodeData extends Record<string, unknown> { label: string; kind: FlowNodeKind }
type GraphNode = Node<GraphNodeData>;

const DIAGRAM_TYPES: Array<{ kind: FlowNodeKind; label: string }> = [
  { kind: "start", label: "Start / end" }, { kind: "process", label: "Process" }, { kind: "decision", label: "Decision" }, { kind: "document", label: "Document" },
];
const ARCH_TYPES: Array<{ kind: FlowNodeKind; label: string }> = [
  { kind: "client", label: "Client" }, { kind: "web-app", label: "Web app" }, { kind: "api", label: "API" }, { kind: "service", label: "Service" }, { kind: "database", label: "Database" }, { kind: "cache", label: "Cache" }, { kind: "queue", label: "Queue" }, { kind: "storage", label: "Storage" }, { kind: "external", label: "External system" },
];
const createId = () => crypto.randomUUID();
const architectureAccent: Partial<Record<FlowNodeKind, string>> = { client: "#6fa6d9", "web-app": "#5ba69b", api: "#9774c7", service: "#4e91c0", database: "#cf9a4c", cache: "#d07070", queue: "#c480b1", storage: "#7b9b62", external: "#81909d" };

function DiagramFlowNode({ data }: NodeProps<GraphNode>) {
  const isArchitecture = data.kind in architectureAccent;
  return <>
    <Handle type="target" position={Position.Left}/>
    <div className={`diagram-node-shape ${isArchitecture ? "is-architecture" : "is-flowchart"} is-${data.kind}`} style={isArchitecture ? { "--node-accent": architectureAccent[data.kind] } as CSSProperties : undefined}>
      <span>{data.label}</span>
    </div>
    <Handle type="source" position={Position.Right}/>
  </>;
}
const nodeTypes = { diagram: DiagramFlowNode };

function projectNodes(document: DiagramDocument): GraphNode[] {
  return document.nodes.map((node) => ({ id: node.id, type: "diagram", position: node.position, data: { label: node.label, kind: node.kind }, style: { width: 174, height: node.kind === "decision" ? 84 : 64, padding: 0, border: "none", borderRadius: 0, background: "transparent", boxShadow: "none" } }));
}
function projectEdges(document: DiagramDocument): Edge[] {
  return document.connections.map((edge) => ({ id: edge.id, source: edge.source, target: edge.target, label: edge.label || undefined, type: "smoothstep", markerEnd: { type: MarkerType.ArrowClosed }, style: { strokeWidth: 1.8 } }));
}
function makeNode(document: DiagramDocument, kind: FlowNodeKind): DiagramNode {
  const index = document.nodes.length;
  const labels: Record<FlowNodeKind, string> = { process: "Process", decision: "Decision", start: "Start", end: "End", document: "Document", client: "Client", "web-app": "Web app", api: "API", service: "Service", database: "Database", cache: "Cache", queue: "Queue", storage: "Storage", external: "External system" };
  return { id: createId(), kind, label: labels[kind], description: "", position: { x: 80 + (index % 4) * 220, y: 80 + Math.floor(index / 4) * 135 } };
}

export function DiagramWorkspace({ kind }: { kind: DiagramKind }) {
  const title = kind === "diagram" ? "Diagram Studio" : "Architecture Designer";
  const types = kind === "diagram" ? DIAGRAM_TYPES : ARCH_TYPES;
  const [document, setDocument] = useState<DiagramDocument>(() => createDiagramDocument(kind));
  const [projects, setProjects] = useState<DiagramDocument[]>([]);
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState("");
  const [selectedEdgeId, setSelectedEdgeId] = useState("");
  const [connectionTarget, setConnectionTarget] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState("Loading");
  const [error, setError] = useState("");
  const [lastDeletion, setLastDeletion] = useState<DiagramDocument | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const selectedNode = document.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedEdge = document.connections.find((edge) => edge.id === selectedEdgeId) ?? null;
  const markDocumentChanged = (next: SetStateAction<DiagramDocument>) => { setDocument(next); setSaveState("Saving…"); setLastDeletion(null); };

  const applyDocument = useCallback((next: DiagramDocument) => {
    setDocument(next); setNodes(projectNodes(next)); setEdges(projectEdges(next)); setSelectedNodeId(""); setSelectedEdgeId(""); setConnectionTarget(""); setLastDeletion(null);
  }, []);
  useEffect(() => {
    let active = true;
    void listDiagramDocuments(kind).then((saved) => {
      if (!active) return;
      setProjects(saved); applyDocument(saved[0] ?? createDiagramDocument(kind)); setLoaded(true); setSaveState(saved[0] ? "Saved" : "Not saved yet");
    }).catch((cause: unknown) => { if (!active) return; applyDocument(createDiagramDocument(kind)); setLoaded(true); setSaveState("Save unavailable"); setError(cause instanceof Error ? cause.message : "Could not load saved diagrams."); });
    return () => { active = false; };
  }, [kind, applyDocument]);
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      void saveDiagramDocument(document).then((saved) => { setProjects((current) => [saved, ...current.filter((item) => item.id !== saved.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))); setSaveState("Saved"); }).catch((cause: unknown) => { setSaveState("Save failed"); setError(cause instanceof Error ? cause.message : "Could not save this diagram."); });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [document, loaded]);

  const onNodesChange: OnNodesChange<GraphNode> = useCallback((changes) => setNodes((current) => changes.applyTo(current)), []);
  const onEdgesChange: OnEdgesChange = useCallback((changes) => setEdges((current) => changes.applyTo(current)), []);
  const onConnect: OnConnect = useCallback((connection) => {
    if (!connection.source || !connection.target) return;
    try { const next = connectDiagramNodes(document, { id: createId(), source: connection.source, target: connection.target, label: "" }); markDocumentChanged(next); setEdges(projectEdges(next)); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not connect those nodes."); }
  }, [document]);
  const addNode = (nodeKind: FlowNodeKind) => {
    try { const node = makeNode(document, nodeKind); const next = addDiagramNode(document, node); markDocumentChanged(next); setNodes(projectNodes(next)); setSelectedNodeId(node.id); setSelectedEdgeId(""); setConnectionTarget(""); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not add node."); }
  };
  const updateNode = (patch: Partial<Pick<DiagramNode, "label" | "description" | "kind">>) => {
    if (!selectedNode) return;
    const next = { ...document, nodes: document.nodes.map((node) => node.id === selectedNode.id ? { ...node, ...patch } : node) };
    try { const validated = parseDiagramDocument(next, kind); markDocumentChanged(validated); setNodes(projectNodes(validated)); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "This change is not valid."); }
  };
  const onNodeDragStop = (_: unknown, node: GraphNode) => markDocumentChanged((current) => ({ ...current, nodes: current.nodes.map((item) => item.id === node.id ? { ...item, position: node.position } : item) }));
  const onNodeClick = (_: unknown, node: GraphNode) => { setSelectedNodeId(node.id); setSelectedEdgeId(""); setConnectionTarget(""); };
  const onEdgeClick = (_: unknown, edge: Edge) => { setSelectedEdgeId(edge.id); setSelectedNodeId(""); };
  const updateEdge = (label: string) => { if (!selectedEdge) return; const next = { ...document, connections: document.connections.map((edge) => edge.id === selectedEdge.id ? { ...edge, label } : edge) }; markDocumentChanged(next); setEdges(projectEdges(next)); };
  const updateConnection = (id: string, label: string) => { const next = { ...document, connections: document.connections.map((edge) => edge.id === id ? { ...edge, label } : edge) }; markDocumentChanged(next); setEdges(projectEdges(next)); };
  const deleteSelection = () => {
    if (selectedNode) { const next = removeDiagramNode(document, selectedNode.id); markDocumentChanged(next); setNodes(projectNodes(next)); setEdges(projectEdges(next)); setSelectedNodeId(""); setLastDeletion(document); }
    if (selectedEdge) { const next = { ...document, connections: document.connections.filter((edge) => edge.id !== selectedEdge.id) }; markDocumentChanged(next); setEdges(projectEdges(next)); setSelectedEdgeId(""); setLastDeletion(document); }
  };
  const undoDeletion = () => {
    if (!lastDeletion || lastDeletion.id !== document.id) return;
    applyDocument(lastDeletion); setSaveState("Saving…"); setError("");
  };
  const autoLayout = () => {
    const next = arrangeDiagram(document);
    markDocumentChanged(next); setNodes(projectNodes(next));
  };
  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(document, null, 2)], { type: "application/json" }));
    const anchor = window.document.createElement("a"); anchor.href = url; anchor.download = sanitizeDiagramFilename(document.title); anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportMermaid = () => {
    const url = URL.createObjectURL(new Blob([exportDiagramMermaid(document)], { type: "text/plain" }));
    const anchor = window.document.createElement("a"); anchor.href = url; anchor.download = sanitizeDiagramFilename(document.title).replace(/\.json$/, ".mmd"); anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importJson = async (file: File) => { try { applyDocument(parseDiagramDocument(JSON.parse(await file.text()), kind)); setSaveState("Saving…"); setError(""); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not import this diagram."); } };
  const switchProject = (id: string) => { const next = projects.find((item) => item.id === id); if (next) applyDocument(next); };
  const createProject = () => { applyDocument(createDiagramDocument(kind, `${kind === "diagram" ? "Diagram" : "Architecture"} ${projects.length + 1}`)); setSaveState("Saving…"); };
  const deleteProject = async () => {
    if (projects.length < 2) { setError("Keep at least one saved project. Export it before replacing it."); return; }
    try { await deleteDiagramDocument(document.id); const remaining = projects.filter((item) => item.id !== document.id); setProjects(remaining); applyDocument(remaining[0]!); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete this project."); }
  };
  const summary = useMemo(() => `${document.nodes.length} components · ${document.connections.length} connections`, [document.nodes.length, document.connections.length]);

  return <section className="diagram-workspace" aria-label={`${title} workspace`} aria-busy={!loaded}>
    <header className="diagram-toolbar">
      <div className="diagram-project-controls"><label className="diagram-project-picker">Project<select aria-label="Saved project" disabled={!loaded} value={document.id} onChange={(event) => switchProject(event.target.value)}>{projects.map((item) => <option key={item.id} value={item.id}>{item.title || "Untitled"}</option>)}{!projects.some((item) => item.id === document.id) && <option value={document.id}>{document.title}</option>}</select></label><button type="button" onClick={createProject} disabled={!loaded}>New project</button><button type="button" onClick={() => void deleteProject()} disabled={!loaded || projects.length < 2}>Delete</button></div>
      <label className="diagram-title"><span className="sr-only">Document name</span><input aria-label="Document name" disabled={!loaded} maxLength={120} value={document.title} onChange={(event) => markDocumentChanged((current) => ({ ...current, title: event.target.value }))}/></label>
      <span className="diagram-save-state" role="status">{saveState}</span>
      <div className="diagram-toolbar-actions"><button type="button" onClick={autoLayout} disabled={!loaded} aria-label="Auto arrange" title="Auto arrange"><LayoutDashboard size={16}/><span>Arrange</span></button><button type="button" onClick={() => importRef.current?.click()} disabled={!loaded} aria-label="Import diagram" title="Import JSON"><FileUp size={16}/><span>Import</span></button><button type="button" onClick={exportJson} disabled={!loaded} aria-label="Export diagram" title="Export JSON"><Download size={16}/><span>Export</span></button><button type="button" disabled={!loaded || document.nodes.length === 0} onClick={exportMermaid} aria-label="Export Mermaid" title="Export Mermaid"><FileCode2 size={16}/><span>Mermaid</span></button><button type="button" disabled={!lastDeletion} onClick={undoDeletion} aria-label="Undo deletion" title="Undo last deletion"><Undo2 size={16}/><span>Undo deletion</span></button><input ref={importRef} type="file" accept="application/json,.json" aria-label="Choose diagram JSON file" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importJson(file); event.currentTarget.value = ""; }}/></div>
    </header>
    <div className="diagram-shape-toolbar" role="toolbar" aria-label={`Add ${kind === "diagram" ? "diagram shape" : "architecture component"}`}>
      {types.map((item) => <button type="button" key={item.kind} disabled={!loaded} onClick={() => addNode(item.kind)}><Plus size={14}/>{item.label}</button>)}<span className="diagram-summary">{summary}</span>
    </div>
    <div className="diagram-editor-grid">
      <div className="diagram-canvas" role="region" aria-label="Diagram canvas">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onNodeClick={onNodeClick} onEdgeClick={onEdgeClick} onNodeDragStop={onNodeDragStop} onPaneClick={() => { setSelectedNodeId(""); setSelectedEdgeId(""); setConnectionTarget(""); }} fitView fitViewOptions={{ padding: .2 }} nodesConnectable nodesDraggable elementsSelectable deleteKeyCode={null} minZoom={.2} maxZoom={1}>
          <Background variant={BackgroundVariant.Dots} gap={22} size={1}/><Controls showInteractive={false}/><MiniMap pannable zoomable ariaLabel="Diagram overview" nodeColor={(node) => architectureAccent[(node.data as GraphNodeData).kind] ?? "var(--lycium-color-accent)"}/>
        </ReactFlow>
      </div>
      <aside className="diagram-inspector" aria-label="Selection inspector">
        {selectedNode ? <><div className="diagram-inspector-heading"><h2>Component</h2><button type="button" onClick={deleteSelection} aria-label="Delete selected component"><Trash2 size={15}/></button></div><label>Type<select aria-label="Component type" value={selectedNode.kind} onChange={(event) => updateNode({ kind: event.target.value as FlowNodeKind })}>{types.map((item) => <option key={item.kind} value={item.kind}>{item.label}</option>)}</select></label><label>Name<input aria-label="Component name" maxLength={160} value={selectedNode.label} onChange={(event) => updateNode({ label: event.target.value })}/></label><label>Description<textarea aria-label="Component description" maxLength={1000} rows={4} value={selectedNode.description} onChange={(event) => updateNode({ description: event.target.value })}/></label><label>Connect to<select aria-label="Connect to component" value={connectionTarget} onChange={event => setConnectionTarget(event.target.value)}><option value="">Choose component</option>{document.nodes.filter(node => node.id !== selectedNode.id && !document.connections.some(edge => edge.source === selectedNode.id && edge.target === node.id)).map(node => <option key={node.id} value={node.id}>{node.label}</option>)}</select></label><button type="button" disabled={!connectionTarget || connectionTarget === selectedNode.id || !document.nodes.some(node => node.id === connectionTarget)} onClick={() => { onConnect({source:selectedNode.id,target:connectionTarget,sourceHandle:null,targetHandle:null}); setConnectionTarget(""); }}>Connect components</button></> : selectedEdge ? <><div className="diagram-inspector-heading"><h2>Connection</h2><button type="button" onClick={deleteSelection} aria-label="Delete selected connection"><Trash2 size={15}/></button></div><label>Label<input aria-label="Connection label" maxLength={160} value={selectedEdge.label} onChange={(event) => updateEdge(event.target.value)}/></label><p>Connect components by dragging from one handle to another.</p></> : <div className="diagram-inspector-empty"><strong>Canvas inspector</strong><p>Select a component or connection to edit its details.</p><span>Drag to arrange · Connect handles · Scroll to zoom</span></div>}
      </aside>
    </div>
    <div className="diagram-node-index" aria-label="Components in diagram"><strong>Components</strong>{document.nodes.length ? document.nodes.map((node) => <button key={node.id} type="button" aria-pressed={node.id === selectedNodeId} onClick={() => { setSelectedNodeId(node.id); setSelectedEdgeId(""); setConnectionTarget(""); }}>{node.label}<small>{types.find((item) => item.kind === node.kind)?.label}</small></button>) : <span>Add a component to begin.</span>}</div>
    {document.connections.length > 0 && <section className="diagram-connection-index" aria-label="Connections"><strong>Connections</strong>{document.connections.map((connection) => <label key={connection.id}><span>{document.nodes.find((node) => node.id === connection.source)?.label} → {document.nodes.find((node) => node.id === connection.target)?.label}</span><input aria-label={`Connection label ${connection.id}`} maxLength={160} value={connection.label} placeholder="Add relationship label" onChange={(event) => updateConnection(connection.id, event.target.value)}/><button type="button" aria-label={`Delete connection ${connection.id}`} onClick={() => { const next = { ...document, connections: document.connections.filter((edge) => edge.id !== connection.id) }; markDocumentChanged(next); setEdges(projectEdges(next)); setSelectedEdgeId(""); setLastDeletion(document); }}>×</button></label>)}</section>}
    {error && <p className="diagram-error" role="alert">{error}</p>}{!loaded && <p className="diagram-loading" role="status">Loading saved projects…</p>}
  </section>;
}

export function DiagramStudioUtility() { return <DiagramWorkspace kind="diagram"/>; }
