"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { ArrowDown, ArrowUp, BoxSelect, Circle, Copy, Download, FilePlus2, FolderOpen, Group, Hand, Minus, MousePointer2, Plus, Redo2, Square, Trash2, Type, Undo2, Ungroup, Upload, WandSparkles } from "lucide-react";
import type { Canvas as FabricCanvas, FabricObject } from "fabric";
import { createVectorDocument, parseVectorDocument, vectorFileName, type VectorStudioDocument } from "./vectorStudioModel";
import { getVectorDocument, listVectorDocuments, saveVectorDocument } from "./vectorStudioStorage";
import "./vectorStudio.css";

type EditorTool = "select" | "pan" | "rect" | "ellipse" | "triangle" | "line" | "arrow" | "text" | "freehand";
type FabricSelection = FabricObject & { id?: string; name?: string; text?: string; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number };
type SaveState = "loading" | "saved" | "saving" | "error";

const TOOL_LABELS: Record<EditorTool, string> = { select: "Select", pan: "Pan", rect: "Rectangle", ellipse: "Ellipse", triangle: "Polygon", line: "Line", arrow: "Arrow", text: "Text", freehand: "Freehand" };

function downloadBlob(data: Blob, filename: string) {
  const url = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function VectorStudioUtility() {
  const canvasElement = useRef<HTMLCanvasElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<FabricCanvas | null>(null);
  const [initialDocument] = useState(() => createVectorDocument({ id: "vector-studio-initial" }));
  const documentRef = useRef<VectorStudioDocument>(initialDocument);
  const historyRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const restoringRef = useRef(false);
  const panRef = useRef(false);
  const spaceRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const snapshotTimerRef = useRef<number | null>(null);
  const toolRef = useRef<EditorTool>("select");
  const snapRef = useRef(true);
  const scheduleSaveRef = useRef<() => void>(() => {});
  const [project, setProject] = useState<VectorStudioDocument>(initialDocument);
  const [projects, setProjects] = useState<VectorStudioDocument[]>([]);
  const [saveState, setSaveState] = useState<SaveState>("loading");
  const [selected, setSelected] = useState<FabricSelection | null>(null);
  const [layers, setLayers] = useState<FabricSelection[]>([]);
  const [tool, setTool] = useState<EditorTool>("select");
  const [zoom, setZoom] = useState(1);
  const [notice, setNotice] = useState("");
  const [snapToGrid, setSnapToGrid] = useState(true);
  toolRef.current = tool;
  snapRef.current = snapToGrid;
  const importInput = useRef<HTMLInputElement>(null);
  const openInput = useRef<HTMLInputElement>(null);

  const refreshSelection = useCallback(() => {
    const canvas = canvasRef.current;
    const active = canvas?.getActiveObject() as FabricSelection | undefined;
    setSelected(active ?? null);
    setLayers(canvas?.getObjects().filter((object) => object.type !== "image" || (object as FabricSelection).name !== "paper") as FabricSelection[] ?? []);
  }, []);

  const writeHistory = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || restoringRef.current) return;
    // Coalesce Fabric's multiple events for one edit, but never debounce away
    // two distinct quick user actions (for example, adding shapes rapidly).
    if (snapshotTimerRef.current !== null) return;
    snapshotTimerRef.current = window.setTimeout(() => {
      snapshotTimerRef.current = null;
      const next = JSON.stringify(canvas.toObject(["id", "name"]));
      if (historyRef.current.at(-1) === next) return;
      historyRef.current = [...historyRef.current.slice(-99), next];
      futureRef.current = [];
      scheduleSaveRef.current();
      refreshSelection();
    }, 0);
  }, [refreshSelection]);

  const scheduleSave = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    saveTimerRef.current = window.setTimeout(() => {
      const updated = { ...documentRef.current, canvas: canvas.toObject(["id", "name"]) };
      void saveVectorDocument(updated).then((saved) => {
        documentRef.current = saved;
        setProject(saved);
        setProjects((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
        setSaveState("saved");
      }).catch((error: unknown) => {
        setSaveState("error");
        setNotice(error instanceof Error ? error.message : "Could not save this design.");
      });
    }, 400);
  }, []);
  scheduleSaveRef.current = scheduleSave;

  useEffect(() => {
    let disposed = false;
    let canvas: FabricCanvas | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const initialize = async () => {
      if (!canvasElement.current || !canvasHost.current) return;
      const fabric = await import("fabric");
      if (disposed || !canvasElement.current || !canvasHost.current) return;
      canvas = new fabric.Canvas(canvasElement.current, { width: Math.max(1, canvasHost.current.clientWidth - 48), height: Math.max(1, canvasHost.current.clientHeight - 48), backgroundColor: "#ffffff", selection: true, preserveObjectStacking: true, stopContextMenu: true, fireRightClick: false });
      canvasRef.current = canvas;
      const select = () => refreshSelection();
      canvas.on("selection:created", select);
      canvas.on("selection:updated", select);
      canvas.on("selection:cleared", select);
      canvas.on("object:added", writeHistory);
      canvas.on("object:removed", writeHistory);
      canvas.on("object:modified", writeHistory);
      canvas.on("path:created", writeHistory);
      canvas.on("mouse:wheel", (options) => {
        const event = options.e as WheelEvent;
        const nextZoom = Math.max(0.2, Math.min(4, canvas!.getZoom() * 0.999 ** event.deltaY));
        canvas!.zoomToPoint(new fabric.Point(event.offsetX, event.offsetY), nextZoom);
        setZoom(nextZoom);
        event.preventDefault(); event.stopPropagation();
      });
      canvas.on("mouse:down", (options) => {
        const event = options.e as MouseEvent;
        if (toolRef.current !== "pan" && !spaceRef.current && !event.altKey) return;
        panRef.current = true; canvas!.selection = false; canvas!.setCursor("grabbing");
      });
      canvas.on("mouse:move", (options) => {
        if (!panRef.current) return;
        const event = options.e as MouseEvent;
        const transform = canvas!.viewportTransform;
        transform[4] += event.movementX; transform[5] += event.movementY;
        canvas!.requestRenderAll();
      });
      canvas.on("mouse:up", () => {
        if (!panRef.current) return;
        panRef.current = false; canvas!.selection = true; canvas!.setCursor(tool === "pan" ? "grab" : "default");
      });
      canvas.on("object:moving", (options) => {
        if (!snapRef.current || !options.target) return;
        options.target.set({ left: Math.round((options.target.left ?? 0) / 10) * 10, top: Math.round((options.target.top ?? 0) / 10) * 10 });
      });
      resizeObserver = new ResizeObserver(() => {
        if (!canvas || !canvasHost.current) return;
        canvas.setDimensions({ width: Math.max(1, canvasHost.current.clientWidth - 48), height: Math.max(1, canvasHost.current.clientHeight - 48) });
      });
      resizeObserver.observe(canvasHost.current);

      try {
        const saved = await listVectorDocuments();
        if (disposed) return;
        setProjects(saved);
        const requested = new URLSearchParams(window.location.search).get("project");
        const existing = requested ? await getVectorDocument(requested) : saved[0] ?? null;
        const initial = existing ?? createVectorDocument();
        documentRef.current = initial; setProject(initial);
        if (existing?.canvas) await canvas.loadFromJSON(existing.canvas);
        if (!existing) await saveVectorDocument(initial);
        historyRef.current = [JSON.stringify(canvas.toObject(["id", "name"]))];
        setSaveState("saved");
        refreshSelection();
      } catch (error) {
        setSaveState("error");
        setNotice(error instanceof Error ? error.message : "Vector Studio could not open local project storage.");
      }
    };
    void initialize();
    return () => {
      disposed = true;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (snapshotTimerRef.current !== null) window.clearTimeout(snapshotTimerRef.current);
      resizeObserver?.disconnect();
      canvas?.dispose();
      canvasRef.current = null;
    };
    // Canvas event listeners bind once; stateful handlers read refs or current state through the render callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fabric = import("fabric");
    void fabric.then(({ PencilBrush }) => {
      if (!canvasRef.current) return;
      canvas.isDrawingMode = tool === "freehand";
      if (canvas.isDrawingMode) {
        const brush = new PencilBrush(canvas);
        brush.color = selected?.stroke ?? "#263f59";
        brush.width = 3;
        canvas.freeDrawingBrush = brush;
      }
      canvas.setCursor(tool === "pan" ? "grab" : tool === "select" || tool === "freehand" ? "default" : "crosshair");
      canvas.requestRenderAll();
    });
  }, [tool, selected?.stroke]);

  const addObject = useCallback(async (kind: Exclude<EditorTool, "select" | "pan" | "freehand">) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fabric = await import("fabric");
    const id = crypto.randomUUID();
    const common = { left: 150 + canvas.getObjects().length * 14, top: 115 + canvas.getObjects().length * 12, fill: kind === "text" ? "#263f59" : "#8db5d8", stroke: "#263f59", strokeWidth: 2, opacity: 1, id, name: `${TOOL_LABELS[kind]} ${canvas.getObjects().length + 1}`, objectCaching: false };
    const object = kind === "rect" ? new fabric.Rect({ ...common, width: 180, height: 115, rx: 4, ry: 4 })
      : kind === "ellipse" ? new fabric.Ellipse({ ...common, rx: 75, ry: 48 })
      : kind === "triangle" ? new fabric.Polygon([{ x: 0, y: 100 }, { x: 70, y: 0 }, { x: 140, y: 100 }], { ...common, width: 140, height: 100 })
      : kind === "line" ? new fabric.Line([0, 0, 180, 0], { ...common, fill: "", stroke: common.stroke, strokeWidth: 4 })
      : kind === "arrow" ? new fabric.Path("M 0 0 L 180 0 M 158 -15 L 180 0 L 158 15", { ...common, fill: "", stroke: common.stroke, strokeWidth: 4 })
      : new fabric.Textbox("Double-click to edit", { ...common, width: 250, fontSize: 28, fontFamily: "Arial" });
    canvas.add(object); canvas.setActiveObject(object); canvas.requestRenderAll(); refreshSelection();
  }, [refreshSelection]);

  const restoreSnapshot = useCallback(async (snapshot: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    restoringRef.current = true;
    try { await canvas.loadFromJSON(JSON.parse(snapshot)); canvas.requestRenderAll(); }
    finally { restoringRef.current = false; }
    scheduleSave(); refreshSelection();
  }, [refreshSelection, scheduleSave]);

  const undo = useCallback(async () => {
    if (historyRef.current.length < 2) return;
    futureRef.current.push(historyRef.current.pop()!);
    await restoreSnapshot(historyRef.current.at(-1)!);
  }, [restoreSnapshot]);
  const redo = useCallback(async () => {
    const next = futureRef.current.pop();
    if (!next) return;
    historyRef.current.push(next);
    await restoreSnapshot(next);
  }, [restoreSnapshot]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches("input,textarea,[contenteditable=true]")) return;
      if (event.code === "Space") { spaceRef.current = true; event.preventDefault(); }
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "z") { event.preventDefault(); void (event.shiftKey ? redo() : undo()); }
      if (mod && event.key.toLowerCase() === "y") { event.preventDefault(); void redo(); }
      if (event.key === "Delete" || event.key === "Backspace") { const canvas = canvasRef.current; const active = canvas?.getActiveObjects() ?? []; canvas?.remove(...active); canvas?.discardActiveObject(); canvas?.requestRenderAll(); }
      if (mod && event.key.toLowerCase() === "d") { event.preventDefault(); void duplicateSelection(); }
      if (mod && event.key.toLowerCase() === "c") { void copySelection(); }
      if (mod && event.key.toLowerCase() === "v") { void pasteSelection(); }
    };
    const onKeyUp = (event: KeyboardEvent) => { if (event.code === "Space") spaceRef.current = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); };
  });

  const copyRef = useRef<string[]>([]);
  const copySelection = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const objects = canvas.getActiveObjects();
    const copies = await Promise.all(objects.map((object) => object.clone(["id", "name"])));
    copyRef.current = copies.map((object) => JSON.stringify(object.toObject(["id", "name"])));
  }, []);
  const pasteSelection = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fabric = await import("fabric");
    const pasted = await Promise.all(copyRef.current.map(async (data) => fabric.util.enlivenObjects([JSON.parse(data)])));
    const objects = pasted.flat().filter((object): object is FabricObject => object !== null);
    objects.forEach((object) => { const copy = object as FabricSelection; copy.set({ left: (copy.left ?? 0) + 24, top: (copy.top ?? 0) + 24, id: crypto.randomUUID(), name: `${copy.name ?? "Object"} copy` }); canvas.add(copy); });
    if (objects.length === 1) canvas.setActiveObject(objects[0]);
    else if (objects.length > 1) canvas.setActiveObject(new fabric.ActiveSelection(objects, { canvas }));
    canvas.requestRenderAll(); refreshSelection();
  }, [refreshSelection]);
  const duplicateSelection = useCallback(async () => { await copySelection(); await pasteSelection(); }, [copySelection, pasteSelection]);

  const updateSelected = (property: "fill" | "stroke" | "strokeWidth" | "opacity" | "left" | "top" | "scaleX" | "scaleY", value: string | number) => {
    if (!selected || !canvasRef.current) return;
    selected.set(property, value); selected.setCoords(); canvasRef.current.requestRenderAll(); refreshSelection(); writeHistory();
  };

  const newProject = async () => {
    const canvas = canvasRef.current; if (!canvas) return;
    const next = createVectorDocument(); documentRef.current = next; setProject(next);
    restoringRef.current = true; canvas.clear(); canvas.backgroundColor = "#fff"; canvas.requestRenderAll(); restoringRef.current = false;
    historyRef.current = [JSON.stringify(canvas.toObject(["id", "name"]))]; futureRef.current = [];
    await saveVectorDocument({ ...next, canvas: canvas.toObject(["id", "name"]) }).then((saved) => { documentRef.current = saved; setProject(saved); setProjects((current) => [saved, ...current]); setSaveState("saved"); });
    refreshSelection();
  };

  const openProject = async (id: string) => {
    const next = await getVectorDocument(id); const canvas = canvasRef.current;
    if (!next || !canvas) return;
    restoringRef.current = true; await canvas.loadFromJSON(next.canvas); restoringRef.current = false;
    documentRef.current = next; setProject(next); historyRef.current = [JSON.stringify(canvas.toObject(["id", "name"]))]; futureRef.current = [];
    refreshSelection(); setSaveState("saved");
  };

  const importSvg = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) { setNotice("SVG files are limited to 10 MB."); return; }
    const canvas = canvasRef.current; if (!canvas) return;
    const source = await file.text();
    const safeSvg = DOMPurify.sanitize(source, { USE_PROFILES: { svg: true, svgFilters: true } });
    const fabric = await import("fabric");
    try {
      const parsed = await fabric.loadSVGFromString(safeSvg);
      const group = fabric.util.groupSVGElements(parsed.objects.filter((object): object is FabricObject => object !== null), parsed.options);
      group.set({ left: Math.max(0, (canvas.getWidth() - (group.width ?? 0)) / 2), top: Math.max(0, (canvas.getHeight() - (group.height ?? 0)) / 2), id: crypto.randomUUID(), name: file.name.replace(/\.svg$/i, "") });
      canvas.add(group); canvas.setActiveObject(group); canvas.requestRenderAll(); refreshSelection(); setNotice("SVG imported as editable vector objects.");
    } catch { setNotice("This SVG could not be imported. Check that it is a valid SVG document."); }
  };

  const importDocument = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) { setNotice("Vector project files are limited to 20 MB."); return; }
    try {
      const input = parseVectorDocument(JSON.parse(await file.text()));
      const canvas = canvasRef.current; if (!canvas) return;
      const imported = { ...input, id: crypto.randomUUID(), title: `${input.title} copy`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      restoringRef.current = true; await canvas.loadFromJSON(imported.canvas); restoringRef.current = false;
      documentRef.current = { ...imported, canvas: canvas.toObject(["id", "name"]) }; setProject(documentRef.current);
      await saveVectorDocument(documentRef.current); historyRef.current = [JSON.stringify(canvas.toObject(["id", "name"]))]; refreshSelection(); setSaveState("saved");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not open this vector project."); }
  };

  const exportDocument = () => downloadBlob(new Blob([JSON.stringify({ ...documentRef.current, canvas: canvasRef.current?.toObject(["id", "name"]) }, null, 2)], { type: "application/json" }), vectorFileName(project.title, "json"));
  const exportSvg = () => { const canvas = canvasRef.current; if (!canvas) return; downloadBlob(new Blob([canvas.toSVG()], { type: "image/svg+xml;charset=utf-8" }), vectorFileName(project.title, "svg")); };
  const exportPng = () => { const canvas = canvasRef.current; if (!canvas) return; const url = canvas.toDataURL({ format: "png", multiplier: 2 }); const link = document.createElement("a"); link.href = url; link.download = vectorFileName(project.title, "png"); link.click(); };

  const removeSelection = () => { const canvas = canvasRef.current; if (!canvas) return; canvas.remove(...canvas.getActiveObjects()); canvas.discardActiveObject(); canvas.requestRenderAll(); refreshSelection(); };
  const setLayerSelection = (object: FabricSelection) => { const canvas = canvasRef.current; if (!canvas) return; canvas.setActiveObject(object); canvas.requestRenderAll(); refreshSelection(); };
  const reorderLayer = (direction: "up" | "down") => { const canvas = canvasRef.current; if (!canvas || !selected) return; if (direction === "up") canvas.bringObjectForward(selected); else canvas.sendObjectBackwards(selected); canvas.requestRenderAll(); writeHistory(); refreshSelection(); };
  const groupSelection = () => { const canvas = canvasRef.current; const active = canvas?.getActiveObject() as (FabricSelection & { toGroup?: () => FabricObject; toActiveSelection?: () => FabricObject }) | undefined; if (!canvas || !active) return; if (active.type === "activeSelection") active.toGroup?.(); else if (active.type === "group") active.toActiveSelection?.(); canvas.requestRenderAll(); writeHistory(); refreshSelection(); };

  return (
    <section className="vector-studio" aria-label="Vector Studio workspace">
      <header className="vector-projectbar">
        <div className="vector-project-identity"><strong>Vector Studio</strong><input aria-label="Design name" value={project.title} onChange={(event) => { const title = event.target.value; documentRef.current = { ...documentRef.current, title }; setProject(documentRef.current); scheduleSave(); }} /> <span role="status" className={`vector-save-state is-${saveState}`}>{saveState === "saved" ? "Saved" : saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Opening…"}</span></div>
        <div className="vector-project-actions"><button type="button" title="New design" aria-label="New design" onClick={() => void newProject()}><FilePlus2 size={16}/></button><select aria-label="Saved designs" value={project.id} onChange={(event) => void openProject(event.target.value)}><option value={project.id}>{project.title}</option>{projects.filter((item) => item.id !== project.id).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><button type="button" title="Import SVG" aria-label="Import SVG" onClick={() => importInput.current?.click()}><Upload size={16}/></button><button type="button" title="Open project file" aria-label="Open project file" onClick={() => openInput.current?.click()}><FolderOpen size={16}/></button><button type="button" title="Export project" aria-label="Export project" onClick={exportDocument}><Download size={16}/><span>Project</span></button><button type="button" title="Export SVG" aria-label="Export SVG" onClick={exportSvg}><Download size={16}/><span>SVG</span></button><button type="button" title="Export PNG" aria-label="Export PNG" onClick={exportPng}><Download size={16}/><span>PNG</span></button><input ref={importInput} type="file" accept="image/svg+xml,.svg" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importSvg(file); event.currentTarget.value = ""; }}/><input ref={openInput} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importDocument(file); event.currentTarget.value = ""; }}/></div>
      </header>
      <div className="vector-toolbar" role="toolbar" aria-label="Vector tools">
        <div className="vector-tool-group">{(["select", "pan", "rect", "ellipse", "triangle", "line", "arrow", "text", "freehand"] as EditorTool[]).map((item) => { const Icon = item === "select" ? MousePointer2 : item === "pan" ? Hand : item === "rect" ? Square : item === "ellipse" ? Circle : item === "triangle" ? BoxSelect : item === "line" || item === "arrow" ? Minus : item === "text" ? Type : WandSparkles; return <button type="button" key={item} disabled={saveState === "loading"} className={tool === item ? "is-active" : ""} aria-pressed={tool === item} title={TOOL_LABELS[item]} aria-label={TOOL_LABELS[item]} onClick={() => { setTool(item); if (!["select", "pan", "freehand"].includes(item)) void addObject(item as Exclude<EditorTool,"select"|"pan"|"freehand">); }}><Icon size={16}/><span>{TOOL_LABELS[item]}</span></button>; })}</div>
        <div className="vector-tool-group vector-tool-secondary"><button type="button" disabled={historyRef.current.length < 2} aria-label="Undo" title="Undo (Ctrl/Cmd+Z)" onClick={() => void undo()}><Undo2 size={16}/></button><button type="button" disabled={!futureRef.current.length} aria-label="Redo" title="Redo (Ctrl/Cmd+Shift+Z)" onClick={() => void redo()}><Redo2 size={16}/></button><button type="button" aria-label="Duplicate selection" title="Duplicate selection" onClick={() => void duplicateSelection()}><Copy size={16}/></button><button type="button" aria-label="Group or ungroup selection" title="Group or ungroup" onClick={groupSelection}><Group size={16}/></button><button type="button" aria-label="Move forward" title="Move forward" onClick={() => reorderLayer("up")}><ArrowUp size={16}/></button><button type="button" aria-label="Move backward" title="Move backward" onClick={() => reorderLayer("down")}><ArrowDown size={16}/></button><button type="button" className={snapToGrid ? "is-active" : ""} aria-pressed={snapToGrid} onClick={() => setSnapToGrid((value) => !value)}>Snap</button><button type="button" aria-label="Zoom out" onClick={() => { const next = Math.max(.2, zoom - .1); canvasRef.current?.setZoom(next); setZoom(next); }}><Minus size={16}/></button><span className="vector-zoom-label">{Math.round(zoom * 100)}%</span><button type="button" aria-label="Zoom in" onClick={() => { const next = Math.min(4, zoom + .1); canvasRef.current?.setZoom(next); setZoom(next); }}><Plus size={16}/></button><button type="button" aria-label="Delete selected objects" title="Delete" onClick={removeSelection}><Trash2 size={16}/></button></div>
      </div>
      {notice && <div className="vector-notice" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice("")}>Dismiss</button></div>}
      <div className="vector-workspace">
        <aside className="vector-panel vector-layers-panel" aria-label="Layers"><div className="vector-panel-heading"><strong>Layers</strong><span>{layers.length}</span></div><div className="vector-layer-list">{[...layers].reverse().map((layer) => <button type="button" key={layer.id ?? layer.name} className={selected?.id === layer.id ? "is-selected" : ""} onClick={() => setLayerSelection(layer)}><span className="vector-layer-glyph">◇</span><span>{layer.name ?? layer.type}</span></button>)}{layers.length === 0 && <p>Draw a shape to start your design.</p>}</div></aside>
        <div className="vector-canvas-area"><div className="vector-canvas-host" ref={canvasHost}><canvas ref={canvasElement} aria-label="Vector design canvas"/></div></div>
        <aside className="vector-panel vector-inspector" aria-label="Properties"><div className="vector-panel-heading"><strong>Properties</strong></div>{selected ? <div className="vector-inspector-fields"><label>Fill<input aria-label="Fill color" type="color" value={typeof selected.fill === "string" && /^#[\da-f]{6}$/i.test(selected.fill) ? selected.fill : "#ffffff"} onChange={(event) => updateSelected("fill", event.target.value)}/></label><label>Stroke<input aria-label="Stroke color" type="color" value={typeof selected.stroke === "string" && /^#[\da-f]{6}$/i.test(selected.stroke) ? selected.stroke : "#263f59"} onChange={(event) => updateSelected("stroke", event.target.value)}/></label><label>Stroke width<input aria-label="Stroke width" type="number" min="0" max="30" value={selected.strokeWidth ?? 0} onChange={(event) => updateSelected("strokeWidth", Number(event.target.value))}/></label><label>Opacity<input aria-label="Opacity" type="range" min="0" max="1" step="0.05" value={selected.opacity ?? 1} onChange={(event) => updateSelected("opacity", Number(event.target.value))}/></label><label>X<input aria-label="Object X" type="number" value={Math.round(selected.left ?? 0)} onChange={(event) => updateSelected("left", Number(event.target.value))}/></label><label>Y<input aria-label="Object Y" type="number" value={Math.round(selected.top ?? 0)} onChange={(event) => updateSelected("top", Number(event.target.value))}/></label></div> : <p className="vector-inspector-empty">Select an object to edit its appearance and position.</p>}
          {selected?.type === "activeSelection" && <button type="button" onClick={groupSelection}><Group size={15}/> Group selection</button>}
          {selected?.type === "group" && <button type="button" onClick={groupSelection}><Ungroup size={15}/> Ungroup</button>}
          {selected && <div className="vector-layer-controls"><button type="button" onClick={() => reorderLayer("up")}><ArrowUp size={14}/> Forward</button><button type="button" onClick={() => reorderLayer("down")}><ArrowDown size={14}/> Backward</button><button type="button" onClick={removeSelection}><Trash2 size={14}/> Delete</button></div>}
        </aside>
      </div>
      <footer className="vector-statusbar"><span>{TOOL_LABELS[tool]} tool</span><span>{selected ? `${selected.name ?? selected.type} selected` : "No selection"}</span><span>Scroll to zoom · Space/Alt drag to pan · Delete to remove</span><span>Vector canvas</span></footer>
    </section>
  );
}
