"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addMapLink, addMapNode, EMPTY_CONCEPT_MAP, mapLayout, normalizeConceptMap, removeMapLink, removeMapNode, updateMapLink, updateMapNode } from "./conceptMapModel";
import type { ConceptMapData } from "./conceptMapModel";
import { Background, BackgroundVariant, Controls, MarkerType, MiniMap, ReactFlow } from "@xyflow/react";
import type { Edge, Node, OnConnect, OnEdgesChange, OnNodesChange } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { GitFork, Network, Plus, Trash2 } from "lucide-react";


const STORAGE_KEY = "lycium-concept-map-v1";
const MAPS_INDEX_KEY = "lycium-concept-maps-index-v1";
type MapEntry = { id: string; title: string };
const readMapsIndex = (): MapEntry[] => {
  try {
    const raw = localStorage.getItem(MAPS_INDEX_KEY);
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.filter(item => typeof item === "object" && item !== null && typeof (item as MapEntry).id === "string" && typeof (item as MapEntry).title === "string").slice(0, 50) : [];
  } catch { return []; }
};
const writeMapsIndex = (entries: MapEntry[]) => { try { localStorage.setItem(MAPS_INDEX_KEY, JSON.stringify(entries)); } catch { /* Local storage may be unavailable. */ } };
const mapStorageKey = (id: string) => `${STORAGE_KEY}:${id}`;
const readMapById = (id: string): ConceptMapData => { try { return normalizeConceptMap(JSON.parse(localStorage.getItem(mapStorageKey(id)) || "null")); } catch { return EMPTY_CONCEPT_MAP; } };
type IdeaNode = Node<{ label: string }>;
function newId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function flowNodesFor(map: ConceptMapData): IdeaNode[] {
  const positions = mapLayout(map);
  return map.nodes.map(node => ({ id: node.id, position: { x: positions[node.id]!.x, y: positions[node.id]!.y }, data: { label: node.text }, className: node.parentId === null ? "is-root" : "", style: { width: 190, minHeight: 64, padding: 12, borderRadius: 12, whiteSpace: "normal", lineHeight: 1.35 } }));
}
function flowEdgesFor(map: ConceptMapData): Edge[] {
  const hierarchy = map.nodes.filter(node => node.parentId).map(node => ({ id: `tree-${node.id}`, source: node.parentId!, target: node.id, label: node.relation || undefined, type: "smoothstep", markerEnd: { type: MarkerType.ArrowClosed }, style: { strokeWidth: 2 } }));
  const links = map.links.map(link => ({ id: link.id, source: link.source, target: link.target, label: link.label, type: "smoothstep", markerEnd: { type: MarkerType.ArrowClosed }, style: { strokeWidth: 2, strokeDasharray: map.kind === "mind" ? "5 4" : undefined } }));
  return [...hierarchy, ...links];
}

export function ConceptMapUtility() {
  const [map, setMap] = useState(EMPTY_CONCEPT_MAP);
  const [mapEntries, setMapEntries] = useState<MapEntry[]>([]);
  const [activeMapId, setActiveMapId] = useState<string>("");
  const [newMapTitle, setNewMapTitle] = useState(""), [renameDraft, setRenameDraft] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState("root");
  const [flowNodes, setFlowNodes] = useState<IdeaNode[]>(() => flowNodesFor(EMPTY_CONCEPT_MAP));
  const [flowEdges, setFlowEdges] = useState<Edge[]>(() => flowEdgesFor(EMPTY_CONCEPT_MAP));
  const [draft, setDraft] = useState(""); const [relation, setRelation] = useState(""); const [parentId, setParentId] = useState("root");
  const [linkSource, setLinkSource] = useState("root"); const [linkTarget, setLinkTarget] = useState(""); const [linkLabel, setLinkLabel] = useState(""); const [error, setError] = useState("");
  useEffect(() => {
    const entries = readMapsIndex();
    // Migrate the original single-map storage into the named map collection.
    if (!entries.length) {
      let initial = EMPTY_CONCEPT_MAP;
      try { initial = normalizeConceptMap(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")); } catch { /* Start with an empty map. */ }
      const id = newId();
      try {
        localStorage.setItem(mapStorageKey(id), JSON.stringify(initial));
        entries.push({ id, title: initial.title });
        writeMapsIndex(entries);
      } catch { /* Local storage may be unavailable. */ }
    }
    const activeId = entries[0]?.id ?? "";
    const activeMap = activeId ? readMapById(activeId) : EMPTY_CONCEPT_MAP;
    setMapEntries(entries); setActiveMapId(activeId); setMap(activeMap); setSelectedId(activeMap.nodes[0]!.id); setParentId(activeMap.nodes[0]!.id); setLinkSource(activeMap.nodes[0]!.id);
    setFlowNodes(flowNodesFor(activeMap)); setFlowEdges(flowEdgesFor(activeMap)); setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded || !activeMapId) return;
    try { localStorage.setItem(mapStorageKey(activeMapId), JSON.stringify(map)); const entries = readMapsIndex().filter(item => item.id !== activeMapId); const nextEntries = [{ id: activeMapId, title: map.title || "Untitled map" }, ...entries]; writeMapsIndex(nextEntries); setMapEntries(nextEntries); } catch { setError("Could not save this map in browser storage."); }
  }, [map, loaded, activeMapId]);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch { setError("Could not save this map in browser storage."); } } }, [map, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (activeMapId && event.key === mapStorageKey(activeMapId)) { const next = readMapById(activeMapId); setMap(next); setFlowNodes(flowNodesFor(next)); setFlowEdges(flowEdgesFor(next)); } }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, [activeMapId]);

  const selected = map.nodes.find(node => node.id === selectedId) ?? map.nodes[0]!;
  const onNodesChange: OnNodesChange<IdeaNode> = useCallback(changes => setFlowNodes(current => changes.applyTo(current)), []);
  const onEdgesChange: OnEdgesChange = useCallback(changes => setFlowEdges(current => changes.applyTo(current)), []);
  const onConnect: OnConnect = useCallback(connection => {
    if (!connection.source || !connection.target) return;
    try { setMap(addMapLink(map, { id: newId(), source: connection.source!, target: connection.target!, label: map.kind === "concept" ? "relates to" : "related idea" })); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "That connection could not be added."); }
  }, [map]);
  const onNodeDragStop = useCallback((_: unknown, node: IdeaNode) => setMap(current => ({ ...current, nodes: current.nodes.map(item => item.id === node.id ? { ...item, x: node.position.x, y: node.position.y } : item) })), []);
  const onNodeClick = useCallback((_: unknown, node: IdeaNode) => { setSelectedId(node.id); setParentId(node.id); }, []);
  const addIdea = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try {
      const id = newId();
      const parentPosition = flowNodes.find(node => node.id === parentId)?.position ?? { x: 0, y: 0 };
      const siblingCount = map.nodes.filter(node => node.parentId === parentId).length;
      const position = map.kind === "concept" ? { x: parentPosition.x + (siblingCount - .5) * 230, y: parentPosition.y + 160 } : { x: parentPosition.x + (siblingCount % 2 ? -230 : 230), y: parentPosition.y + Math.ceil(siblingCount / 2) * 125 };
      setMap(addMapNode(map, { id, text: draft, parentId, relation, ...position }));
      setFlowNodes(current => [...current, { id, position, data: { label: draft.trim() }, style: { width: 190, minHeight: 64, padding: 12, borderRadius: 12, whiteSpace: "normal", lineHeight: 1.35 } }]);
      setSelectedId(id); setParentId(id); setDraft(""); setRelation("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Check the idea and relationship."); }
  };
  const addLink = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try { setMap(addMapLink(map, { id: newId(), source: linkSource, target: linkTarget, label: linkLabel })); setLinkLabel(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Check the relationship."); }
  };
  const changeKind = (kind: ConceptMapData["kind"]) => {
    const next = { ...map, kind, nodes: map.nodes.map(node => ({ ...node, x: undefined, y: undefined })) };
    setMap(next); setFlowNodes(flowNodesFor(next));
  };

  const edges = useMemo(() => flowEdgesFor(map), [map]);
  useEffect(() => setFlowEdges(edges), [edges]);

  return <section className="concept-map" aria-label="Mind Map and Concept Map" aria-busy={!loaded}>
    <header className="concept-map-heading"><div><span><Network size={18} aria-hidden="true"/> Project workspace</span><p>Arrange ideas, connect concepts, and label their relationships. Maps stay in this browser.</p></div>
      <div className="concept-map-projects">
        <label>Map project<select aria-label="Current map project" value={activeMapId} onChange={event => { const nextId = event.target.value; const nextMap = nextId ? readMapById(nextId) : EMPTY_CONCEPT_MAP; setActiveMapId(nextId); setMap(nextMap); setSelectedId(nextMap.nodes[0]!.id); setParentId(nextMap.nodes[0]!.id); setLinkSource(nextMap.nodes[0]!.id); setLinkTarget(""); setFlowNodes(flowNodesFor(nextMap)); setFlowEdges(flowEdgesFor(nextMap)); }}>{mapEntries.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}{!mapEntries.length && <option value="">My study map</option>}</select></label>
        <form onSubmit={event => { event.preventDefault(); const title = newMapTitle.trim() || `Map ${mapEntries.length + 1}`; const id = `map-${crypto.randomUUID()}`; const nextMap = { ...EMPTY_CONCEPT_MAP, id: (EMPTY_CONCEPT_MAP as unknown as {id?:string}).id }; void nextMap.id; const freshMap: ConceptMapData = { version: 1, kind: map.kind, title, nodes: [{ id: "root", text: "Main idea", parentId: null, relation: "" }], links: [] }; try { localStorage.setItem(mapStorageKey(id), JSON.stringify(freshMap)); const entries = readMapsIndex(); writeMapsIndex([{ id, title }, ...entries]); setMapEntries(readMapsIndex()); setActiveMapId(id); setMap(freshMap); setSelectedId("root"); setParentId("root"); setLinkSource("root"); setLinkTarget(""); setFlowNodes(flowNodesFor(freshMap)); setFlowEdges(flowEdgesFor(freshMap)); setNewMapTitle(""); setError(""); } catch { setError("Could not save this map in browser storage."); } }}>
          <input type="text" aria-label="New map name" placeholder="New map name" maxLength={100} value={newMapTitle} onChange={event => setNewMapTitle(event.target.value)}/><button type="submit" aria-label="Create new map">New map</button>
        </form>
        {activeMapId && mapEntries.some(entry => entry.id === activeMapId) && <><label>Rename to<input aria-label="Rename map" type="text" value={renameDraft} placeholder={map.title} maxLength={100} onChange={event => setRenameDraft(event.target.value)}/></label><button type="button" className="concept-map-rename" disabled={!renameDraft.trim() || renameDraft.trim() === map.title} onClick={() => { const next = { ...map, title: renameDraft.trim() }; setMap(next); const entries = readMapsIndex().map(entry => entry.id === activeMapId ? { ...entry, title: next.title } : entry); writeMapsIndex(entries); setMapEntries(entries); setRenameDraft(""); }} aria-label="Apply new map name">Rename</button>
        <button type="button" className="concept-map-delete" aria-label={`Delete map ${map.title}`} onClick={() => { const entries = readMapsIndex().filter(entry => entry.id !== activeMapId); writeMapsIndex(entries); setMapEntries(entries); try { localStorage.removeItem(mapStorageKey(activeMapId)); } catch { /* Local storage may be unavailable. */ } const nextId = entries[0]?.id ?? newId(); const nextMap = entries.length ? readMapById(nextId) : EMPTY_CONCEPT_MAP; setActiveMapId(nextId); setMap(nextMap); setSelectedId(nextMap.nodes[0]!.id); setParentId(nextMap.nodes[0]!.id); setLinkSource(nextMap.nodes[0]!.id); setLinkTarget(""); setFlowNodes(flowNodesFor(nextMap)); setFlowEdges(flowEdgesFor(nextMap)); }}>Delete</button></>}
      </div><label>Map title<input aria-label="Map title" maxLength={100} value={map.title} onChange={event => setMap(current => ({ ...current, title: event.target.value }))}/></label></header>
    <div className="concept-map-kind" role="group" aria-label="Map type"><button type="button" aria-pressed={map.kind === "mind"} onClick={() => changeKind("mind")}><GitFork size={15}/> Mind map</button><button type="button" aria-pressed={map.kind === "concept"} onClick={() => changeKind("concept")}><Network size={15}/> Concept map</button><span>{map.kind === "mind" ? "Branch related ideas around a central topic." : "Explain ideas with labeled propositions and cross-links."}</span></div>
    <div className={`concept-map-canvas is-${map.kind}`} role="region" aria-label={`${map.kind === "mind" ? "Mind" : "Concept"} map editor`}>
      <ReactFlow nodes={flowNodes} edges={flowEdges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} onNodeClick={onNodeClick} onNodeDragStop={onNodeDragStop} fitView fitViewOptions={{ padding: .2 }} nodesConnectable nodesDraggable deleteKeyCode={null}>
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
        <Controls showInteractive={false}/>
        <MiniMap pannable zoomable ariaLabel="Map overview"/>
      </ReactFlow>
    </div>
    <div className="concept-map-node-list" aria-label="Ideas in this map"><h3>Ideas</h3>{map.nodes.map(node => <button type="button" key={node.id} aria-pressed={node.id === selectedId} onClick={() => { setSelectedId(node.id); setParentId(node.id); }}>{node.parentId && <span aria-hidden="true">↳ </span>}{node.text}</button>)}</div>
    <div className="concept-map-tools">
      {selected && <div className="concept-map-selected"><h3>Edit idea</h3><label>Selected idea<input aria-label="Selected idea text" maxLength={160} value={selected.text} onChange={event => { const text = event.target.value; setMap(current => updateMapNode(current, selected.id, { text })); setFlowNodes(current => current.map(node => node.id === selected.id ? { ...node, data: { label: text } } : node)); }}/></label>{selected.parentId && <label>Parent idea<select aria-label="Parent idea" value={selected.parentId} onChange={event => { try { const next = updateMapNode(map, selected.id, { parentId: event.target.value }); setMap(next); setError(""); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not move this branch."); } }}>{map.nodes.filter(node => node.id !== selected.id).map(node => <option key={node.id} value={node.id}>{node.text}</option>)}</select></label>}{selected.parentId && <label>Branch relationship<input aria-label="Branch relationship" maxLength={100} value={selected.relation} placeholder="includes, causes, contrasts with…" onChange={event => { const relation = event.target.value; setMap(current => updateMapNode(current, selected.id, { relation })); }}/></label>}{selected.parentId && <button type="button" className="concept-map-delete" aria-label={`Delete ${selected.text} and its branches`} onClick={() => { const next = removeMapNode(map, selected.id); setMap(next); setFlowNodes(flowNodesFor(next)); setSelectedId(selected.parentId!); setParentId(next.nodes.some(n => n.id === parentId) ? parentId : selected.parentId!); setLinkSource(next.nodes.some(n => n.id === linkSource) ? linkSource : selected.parentId!); setLinkTarget(next.nodes.some(n => n.id === linkTarget) ? linkTarget : ""); setError(""); }}><Trash2 size={15}/> Delete branch</button>}</div>}
      <form className="concept-map-add" onSubmit={addIdea}><h3><Plus size={16}/> Add an idea</h3><label>Connect to<select aria-label="Connect to idea" value={parentId} onChange={event => setParentId(event.target.value)}>{map.nodes.map(node => <option key={node.id} value={node.id}>{node.text}</option>)}</select></label><label>New idea<input aria-label="New idea" maxLength={160} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Add a related idea" required/></label><label>Relationship<input aria-label="New relationship" maxLength={100} value={relation} onChange={event => setRelation(event.target.value)} placeholder={map.kind === "concept" ? "because, contains, causes…" : "optional"}/></label><button type="submit" disabled={map.nodes.length >= 100}><Plus size={15}/> Add idea</button></form>
      <form className="concept-map-link" onSubmit={addLink}><h3>Connect two ideas</h3><label>From<select aria-label="Relationship source" value={linkSource} onChange={event => setLinkSource(event.target.value)}>{map.nodes.map(node => <option key={node.id} value={node.id}>{node.text}</option>)}</select></label><label>To<select aria-label="Relationship target" value={linkTarget} onChange={event => setLinkTarget(event.target.value)}><option value="">Choose an idea</option>{map.nodes.filter(node => node.id !== linkSource).map(node => <option key={node.id} value={node.id}>{node.text}</option>)}</select></label><label>Relationship<input aria-label="Relationship label" maxLength={100} value={linkLabel} onChange={event => setLinkLabel(event.target.value)} placeholder="depends on, supports, differs from…" required/></label><button type="submit" disabled={map.links.length >= 200}>Add connection</button>{map.links.map(link => <div className="concept-map-link-row" key={link.id}><span>{map.nodes.find(node => node.id === link.source)?.text} → {map.nodes.find(node => node.id === link.target)?.text}</span><input aria-label="Edit connection label" value={link.label} onChange={event => setMap(current => updateMapLink(current, link.id, event.target.value))}/><button type="button" aria-label="Delete connection" onClick={() => setMap(current => removeMapLink(current, link.id))}><Trash2 size={14}/></button></div>)}</form>
    </div>
    {error && <p role="alert">{error}</p>}{!loaded && <p role="status">Loading your map…</p>}
    <footer>Drag ideas to arrange them. Connect node handles or use the form for labeled relationships. Mind and concept maps share saved ideas and links.</footer>
  </section>;
}
