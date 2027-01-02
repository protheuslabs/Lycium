"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { ArrowDown, ArrowUp, BoxSelect, Circle, Copy, Download, FilePlus2, FolderOpen, Group, Hand, Minus, MousePointer2, Plus, Redo2, Square, Trash2, Type, Undo2, Ungroup, Upload, WandSparkles } from "lucide-react";
import type { Canvas as FabricCanvas, FabricObject } from "fabric";
import { createVectorDocument, parseVectorDocument, vectorFileName, type VectorStudioDocument } from "./vectorStudioModel";
import { getVectorDocument, listVectorDocuments, saveVectorDocument } from "./vectorStudioStorage";
import type { UtilityComponentProps } from "./utilityRegistry";
import "./vectorStudio.css";

type EditorTool = "select" | "pan" | "rect" | "ellipse" | "triangle" | "line" | "arrow" | "text" | "freehand";
type FabricSelection = FabricObject & { id?: string; name?: string; text?: string; fill?: string; stroke?: string; strokeWidth?: number; opacity?: number; componentKey?: string; componentRole?: "master" | "instance" };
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

export function VectorStudioUtility(props?: UtilityComponentProps & { variant?: "vector" | "ui" }) {
  const variant = props?.variant ?? "vector";
  const canvasElement = useRef<HTMLCanvasElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<FabricCanvas | null>(null);
  const [initialDocument] = useState(() => createVectorDocument({ id: `vector-studio-${variant}-initial`, kind: variant, title: variant === "ui" ? "Untitled interface" : "Untitled vector design" }));
  const documentRef = useRef<VectorStudioDocument>(initialDocument);
  const historyRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const restoringRef = useRef(false);
  const panRef = useRef(false);
  const spaceRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const saveRevisionRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const snapshotTimerRef = useRef<number | null>(null);
  const toolRef = useRef<EditorTool>("select");
  const snapRef = useRef(true);
  const gridRef = useRef(10);
  const pathEditRef = useRef<{ object: FabricObject; controls: FabricObject["controls"] } | null>(null);
  const scheduleSaveRef = useRef<() => void>(() => {});
  const [project, setProject] = useState<VectorStudioDocument>(initialDocument);
  const [projects, setProjects] = useState<VectorStudioDocument[]>([]);
  const [saveState, setSaveState] = useState<SaveState>("loading");
  const [selected, setSelected] = useState<FabricSelection | null>(null);
  const [, setSelectionRevision] = useState(0);
  const [layers, setLayers] = useState<FabricSelection[]>([]);
  const [tool, setTool] = useState<EditorTool>("select");
  const [zoom, setZoom] = useState(1);
  const [notice, setNotice] = useState("");
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [gridSize, setGridSize] = useState(10);
  const [editingPath, setEditingPath] = useState(false);
  gridRef.current = gridSize;
  toolRef.current = tool;
  snapRef.current = snapToGrid;
  const importInput = useRef<HTMLInputElement>(null);
  const openInput = useRef<HTMLInputElement>(null);

  const refreshSelection = useCallback(() => {
    const canvas = canvasRef.current;
    const active = canvas?.getActiveObject() as FabricSelection | undefined;
    if (pathEditRef.current && pathEditRef.current.object !== active) {
      pathEditRef.current.object.controls = pathEditRef.current.controls;
      pathEditRef.current = null; setEditingPath(false);
    }
    setSelected(active ?? null);
    setLayers(canvas?.getObjects().filter((object) => object.type !== "image" || (object as FabricSelection).name !== "paper") as FabricSelection[] ?? []);
    setSelectionRevision((revision) => revision + 1);
  }, []);

  const writeHistory = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || restoringRef.current) return;
    // Coalesce Fabric's multiple events for one edit, but never debounce away
    // two distinct quick user actions (for example, adding shapes rapidly).
    if (snapshotTimerRef.current !== null) return;
    snapshotTimerRef.current = window.setTimeout(() => {
      snapshotTimerRef.current = null;
      const next = JSON.stringify(canvas.toObject(["id", "name", "componentKey", "componentRole"]));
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
    const revision = ++saveRevisionRef.current;
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const updated = { ...documentRef.current, canvas: canvas.toObject(["id", "name", "componentKey", "componentRole"]) };
      saveQueueRef.current = saveQueueRef.current.then(async () => {
        const saved = await saveVectorDocument(updated);
        if (revision !== saveRevisionRef.current) return;
        documentRef.current = saved;
        setProject(saved);
        setProjects((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
        setSaveState("saved");
      }).catch((error: unknown) => {
        if (revision !== saveRevisionRef.current) return;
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
        options.target.set({ left: Math.round((options.target.left ?? 0) / gridRef.current) * gridRef.current, top: Math.round((options.target.top ?? 0) / gridRef.current) * gridRef.current });
      });
      resizeObserver = new ResizeObserver(() => {
        if (!canvas || !canvasHost.current) return;
        canvas.setDimensions({ width: Math.max(1, canvasHost.current.clientWidth - 48), height: Math.max(1, canvasHost.current.clientHeight - 48) });
      });
      resizeObserver.observe(canvasHost.current);

      try {
        const saved = await listVectorDocuments(variant);
        if (disposed) return;
        setProjects(saved);
        const requested = new URLSearchParams(window.location.search).get("project");
        const requestedDocument = requested ? await getVectorDocument(requested) : null;
        const existing = requestedDocument?.kind === variant ? requestedDocument : saved[0] ?? null;
        const initial = existing ?? createVectorDocument({ kind: variant, title: variant === "ui" ? "Untitled interface" : "Untitled vector design" });
        documentRef.current = initial; setProject(initial);
        if (existing?.canvas) await canvas.loadFromJSON(existing.canvas);
        if (!existing) await saveVectorDocument(initial);
        historyRef.current = [JSON.stringify(canvas.toObject(["id", "name", "componentKey", "componentRole"]))];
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
  }, [variant]);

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

  const addArtboard = async (preset: "Desktop" | "Tablet" | "Mobile") => {
    const canvas = canvasRef.current;
    if (!canvas || variant !== "ui") return;
    const fabric = await import("fabric");
    const dimensions = preset === "Desktop" ? { width: 1280, height: 800 } : preset === "Tablet" ? { width: 768, height: 1024 } : { width: 375, height: 812 };
    const existing = canvas.getObjects().filter((item) => (item as FabricSelection).name?.startsWith("Artboard · "));
    const previous = existing.at(-1);
    const left = previous ? (previous.left ?? 0) + (previous.getScaledWidth?.() ?? previous.width ?? dimensions.width) + 64 : 40;
    const top = 40;
    const frame = new fabric.Rect({ left: 0, top: 0, width: dimensions.width, height: dimensions.height, fill: "#ffffff", stroke: "#cbd5e1", strokeWidth: 1, selectable: false, evented: false });
    const caption = new fabric.Textbox(`${preset} · ${dimensions.width} × ${dimensions.height}`, { left: 12, top: -28, width: dimensions.width - 24, fontSize: 16, fill: "#64748b", selectable: false, evented: false });
    const group = new fabric.Group([frame, caption], { left, top, selectable: false, evented: false, objectCaching: false });
    (group as FabricSelection).id = crypto.randomUUID(); (group as FabricSelection).name = `Artboard · ${preset}`;
    canvas.add(group); canvas.sendObjectToBack(group); canvas.requestRenderAll(); writeHistory();
    const zoomToFit = Math.max(.2, Math.min(.8, (canvas.getWidth() - 64) / (dimensions.width + 64), (canvas.getHeight() - 64) / (dimensions.height + 64)));
    const transform = canvas.viewportTransform;
    if (transform) {
      transform[0] = zoomToFit; transform[3] = zoomToFit;
      transform[4] = (canvas.getWidth() - dimensions.width * zoomToFit) / 2 - left * zoomToFit;
      transform[5] = (canvas.getHeight() - dimensions.height * zoomToFit) / 2 - top * zoomToFit;
      canvas.setViewportTransform(transform);
    } else canvas.setZoom(zoomToFit);
    setZoom(zoomToFit);
    setNotice(`${preset} artboard added. Add components from the toolbar.`);
  };

  const addUiComponent = async (kind: "heading" | "button" | "input" | "card" | "image") => {
    const canvas = canvasRef.current;
    if (!canvas || variant !== "ui") return;
    const fabric = await import("fabric");
    const frame = canvas.getObjects().filter((item) => (item as FabricSelection).name?.startsWith("Artboard · ")).at(-1);
    const left = (frame?.left ?? 40) + 28 + canvas.getObjects().filter((item) => (item as FabricSelection).name?.startsWith("[ui] ")).length * 18;
    const top = (frame?.top ?? 40) + 48 + canvas.getObjects().filter((item) => (item as FabricSelection).name?.startsWith("[ui] ")).length * 22;
    if (kind === "heading") {
      const heading = new fabric.Textbox("Page heading", { left, top, width: 330, fontSize: 36, fontWeight: "bold", fill: "#172b4d", id: crypto.randomUUID(), name: "[ui] Heading" });
      canvas.add(heading); canvas.setActiveObject(heading);
    } else {
      const isButton = kind === "button";
      const width = kind === "input" ? 300 : kind === "card" ? 300 : isButton ? 160 : 260;
      const height = kind === "card" ? 170 : isButton ? 48 : 52;
      const surface = new fabric.Rect({ width, height, rx: kind === "card" ? 12 : 7, ry: kind === "card" ? 12 : 7, fill: kind === "button" ? "#2563eb" : "#ffffff", stroke: kind === "button" ? "#2563eb" : "#cbd5e1", strokeWidth: 1 });
      const content = kind === "card" ? new fabric.Textbox("Card title\nSupporting content", { left: 16, top: 20, width: width - 32, height: height - 30, fontSize: 17, fill: "#172b4d" })
        : kind === "image" ? new fabric.Textbox("Image placeholder", { left: 10, top: 15, width: width - 20, fontSize: 14, textAlign: "center", fill: "#64748b" })
        : new fabric.Textbox(kind === "button" ? "Continue" : "Email address", { left: 12, top: isButton ? 14 : 16, width: width - 24, fontSize: 15, textAlign: isButton ? "center" : "left", fill: isButton ? "#ffffff" : "#475569" });
      const group = new fabric.Group([surface, content], { left, top, subTargetCheck: true, objectCaching: false });
      (group as FabricSelection).id = crypto.randomUUID(); (group as FabricSelection).name = `[ui] ${kind === "image" ? "Image" : kind[0].toUpperCase() + kind.slice(1)}`;
      canvas.add(group); canvas.setActiveObject(group);
    }
    canvas.requestRenderAll(); refreshSelection(); writeHistory();
  };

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
      if (target?.matches("input,textarea,select,[contenteditable=true]")) return;
      if (event.code === "Space" && target?.closest("button,a,[role=button]")) return;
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
    const copies = await Promise.all(objects.map((object) => object.clone(["id", "name", "componentKey", "componentRole"])));
    copyRef.current = copies.map((object) => JSON.stringify(object.toObject(["id", "name", "componentKey", "componentRole"])));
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

  function defineComponent() {
    if (!selected || selected.type !== "group" || !canvasRef.current) return;
    selected.set({ componentKey: selected.componentKey ?? crypto.randomUUID(), componentRole: "master" });
    canvasRef.current.requestRenderAll(); writeHistory(); refreshSelection();
  }
  async function insertComponent() {
    const canvas = canvasRef.current;
    if (!canvas || !selected || selected.componentRole !== "master") return;
    const instance = await selected.clone(["id", "name", "componentKey", "componentRole"]) as FabricSelection;
    instance.set({ id: crypto.randomUUID(), componentRole: "instance", left: (selected.left ?? 0) + 24, top: (selected.top ?? 0) + 24 });
    canvas.add(instance); canvas.setActiveObject(instance); canvas.requestRenderAll(); writeHistory(); refreshSelection();
  }
  async function syncComponent() {
    const canvas = canvasRef.current;
    if (!canvas || !selected || selected.componentRole !== "master" || !selected.componentKey) return;
    const fabric = await import("fabric");
    const collect = (objects: FabricObject[]): FabricSelection[] => objects.flatMap(object => {
      const item = object as FabricSelection;
      const match = item.componentKey === selected.componentKey && item.componentRole === "instance" ? [item] : [];
      return object instanceof fabric.Group ? [...match, ...collect(object.getObjects())] : match;
    });
    const instances = collect(canvas.getObjects());
    const replacements = await Promise.all(instances.map(async old => ({
      old, copy: await selected.clone(["id", "name", "componentKey", "componentRole"]) as FabricSelection,
    })));
    for (const { old, copy } of replacements) {
      const parent = old.group instanceof fabric.Group ? old.group : null;
      const index = (parent ?? canvas).getObjects().indexOf(old);
      if (index < 0) continue;
      if (parent) parent.remove(old); else canvas.remove(old);
      copy.set({ id: old.id, componentRole: "instance", left: old.left, top: old.top, angle: old.angle, scaleX: old.scaleX, scaleY: old.scaleY });
      (parent ?? canvas).insertAt(index, copy); copy.setCoords();
    }
    canvas.requestRenderAll(); writeHistory(); refreshSelection();
  }

  const updateSelected = (property: "name" | "fill" | "stroke" | "strokeWidth" | "opacity" | "left" | "top" | "scaleX" | "scaleY", value: string | number) => {
    if (!selected || !canvasRef.current) return;
    selected.set(property, value); selected.setCoords(); canvasRef.current.requestRenderAll(); refreshSelection(); writeHistory();
  };
  const uiChildren = selected?.type === "group" ? (selected as FabricSelection & { getObjects: () => FabricSelection[] }).getObjects() : [];
  const uiTextObject = selected?.type === "textbox" ? selected : uiChildren.find((item) => item.type === "textbox");
  const uiSurfaceObject = uiChildren.find((item) => item.type === "rect");
  const updateUiText = (text: string) => {
    if (!uiTextObject || !canvasRef.current) return;
    uiTextObject.set("text", text); uiTextObject.setCoords(); canvasRef.current.requestRenderAll(); writeHistory(); refreshSelection();
  };
  const updateUiSurface = (color: string) => {
    if (!uiSurfaceObject || !canvasRef.current) return;
    uiSurfaceObject.set("fill", color); uiSurfaceObject.setCoords(); canvasRef.current.requestRenderAll(); writeHistory(); refreshSelection();
  };

  // Capture the old design before any project transition replaces Fabric's
  // canvas. Waiting for the queued writes also prevents an older save from
  // setting the active project after the new design has opened.
  const flushCurrentProject = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    if (snapshotTimerRef.current !== null) window.clearTimeout(snapshotTimerRef.current);
    saveTimerRef.current = null; snapshotTimerRef.current = null;
    ++saveRevisionRef.current;
    const snapshot = { ...documentRef.current, canvas: canvas.toObject(["id", "name", "componentKey", "componentRole"]) };
    await saveQueueRef.current;
    const saved = await saveVectorDocument(snapshot);
    setProjects(current => [saved, ...current.filter(item => item.id !== saved.id)]);
  };

  const newProject = async () => {
    const canvas = canvasRef.current; if (!canvas) return;
    try { await flushCurrentProject(); } catch { setNotice("Could not save the current design; project change canceled."); return; }
    const next = createVectorDocument({ kind: variant, title: variant === "ui" ? "Untitled interface" : "Untitled vector design" }); documentRef.current = next; setProject(next);
    restoringRef.current = true; canvas.clear(); canvas.backgroundColor = "#fff"; canvas.requestRenderAll(); restoringRef.current = false;
    historyRef.current = [JSON.stringify(canvas.toObject(["id", "name", "componentKey", "componentRole"]))]; futureRef.current = [];
    await saveVectorDocument({ ...next, canvas: canvas.toObject(["id", "name", "componentKey", "componentRole"]) }).then((saved) => { documentRef.current = saved; setProject(saved); setProjects((current) => [saved, ...current]); setSaveState("saved"); });
    refreshSelection();
  };

  const openProject = async (id: string) => {
    try { await flushCurrentProject(); } catch { setNotice("Could not save the current design; project change canceled."); return; }
    const next = await getVectorDocument(id); const canvas = canvasRef.current;
    if (!next || !canvas) return;
    restoringRef.current = true; await canvas.loadFromJSON(next.canvas); restoringRef.current = false;
    documentRef.current = next; setProject(next); historyRef.current = [JSON.stringify(canvas.toObject(["id", "name", "componentKey", "componentRole"]))]; futureRef.current = [];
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
      const objects = parsed.objects.filter((object): object is FabricObject => object !== null);
      if (!objects.length) throw new Error("No editable vector objects.");
      const group = fabric.util.groupSVGElements(objects, parsed.options);
      group.set({ left: Math.max(0, (canvas.getWidth() - (group.width ?? 0)) / 2), top: Math.max(0, (canvas.getHeight() - (group.height ?? 0)) / 2), id: crypto.randomUUID(), name: file.name.replace(/\.svg$/i, "") });
      canvas.add(group); canvas.setActiveObject(group); canvas.requestRenderAll(); refreshSelection(); setNotice("SVG imported as editable vector objects.");
    } catch { setNotice("This SVG could not be imported. Check that it is a valid SVG document."); }
  };

  const importDocument = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) { setNotice("Vector project files are limited to 20 MB."); return; }
    try {
      const input = parseVectorDocument(JSON.parse(await file.text()));
      const canvas = canvasRef.current; if (!canvas) return;
      if (input.kind !== variant) throw new Error(`Open this ${input.kind === "ui" ? "UI Designer" : "Vector Studio"} project in its matching workspace.`);
      await flushCurrentProject();
      const imported = { ...input, id: crypto.randomUUID(), title: `${input.title} copy`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      restoringRef.current = true; await canvas.loadFromJSON(imported.canvas); restoringRef.current = false;
      documentRef.current = { ...imported, canvas: canvas.toObject(["id", "name", "componentKey", "componentRole"]) }; setProject(documentRef.current);
      await saveVectorDocument(documentRef.current); historyRef.current = [JSON.stringify(canvas.toObject(["id", "name", "componentKey", "componentRole"]))]; futureRef.current = []; setProjects(current => [documentRef.current, ...current.filter(item => item.id !== documentRef.current.id)]); refreshSelection(); setSaveState("saved");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not open this vector project."); } finally { restoringRef.current = false; }
  };

  const exportDocument = () => downloadBlob(new Blob([JSON.stringify({ ...documentRef.current, canvas: canvasRef.current?.toObject(["id", "name", "componentKey", "componentRole"]) }, null, 2)], { type: "application/json" }), vectorFileName(project.title, "json"));
  const exportSvg = () => { const canvas = canvasRef.current; if (!canvas) return; downloadBlob(new Blob([canvas.toSVG()], { type: "image/svg+xml;charset=utf-8" }), vectorFileName(project.title, "svg")); };
  const exportPng = () => { const canvas = canvasRef.current; if (!canvas) return; const url = canvas.toDataURL({ format: "png", multiplier: 2 }); const link = document.createElement("a"); link.href = url; link.download = vectorFileName(project.title, "png"); link.click(); };

  const removeSelection = () => { const canvas = canvasRef.current; if (!canvas) return; canvas.remove(...canvas.getActiveObjects()); canvas.discardActiveObject(); canvas.requestRenderAll(); refreshSelection(); };
  const setLayerSelection = (object: FabricSelection) => { const canvas = canvasRef.current; if (!canvas) return; canvas.setActiveObject(object); canvas.requestRenderAll(); refreshSelection(); };
  const reorderLayer = (direction: "up" | "down") => { const canvas = canvasRef.current; if (!canvas || !selected) return; if (direction === "up") canvas.bringObjectForward(selected); else canvas.sendObjectBackwards(selected); canvas.requestRenderAll(); writeHistory(); refreshSelection(); };
  const togglePathEditing = async () => {
    const canvas = canvasRef.current;
    const object = canvas?.getActiveObject();
    if (!canvas || !object) return;
    if (pathEditRef.current) {
      object.controls = pathEditRef.current.controls; pathEditRef.current = null; setEditingPath(false);
    } else {
      const fabric = await import("fabric");
      if (!(object instanceof fabric.Path) || canvas.getActiveObject() !== object) return;
      pathEditRef.current = { object, controls: object.controls };
      object.controls = fabric.controlsUtils.createPathControls(object); setEditingPath(true);
    }
    object.setCoords(); canvas.requestRenderAll();
  };
  const closePath = async () => {
    const canvas = canvasRef.current, object = canvas?.getActiveObject();
    const fabric = await import("fabric");
    if (!canvas || !(object instanceof fabric.Path) || canvas.getActiveObject() !== object) return;
    const closed = object.path.at(-1)?.[0] === "Z";
    if (pathEditRef.current) await togglePathEditing();
    object.set("path", closed ? object.path.slice(0, -1) : [...object.path, ["Z"] as typeof object.path[number]]);
    object.setCoords(); canvas.requestRenderAll(); writeHistory();
  };
  const arrangeFrame = async (direction: "horizontal" | "vertical") => {
    const canvas = canvasRef.current, object = canvas?.getActiveObject();
    const fabric = await import("fabric");
    if (!canvas || !object) return;
    let group = object;
    if (object instanceof fabric.ActiveSelection) {
      const children = object.getObjects();
      canvas.discardActiveObject(); canvas.remove(...children);
      group = new fabric.Group(children, { objectCaching: false });
      (group as FabricSelection).id = crypto.randomUUID(); (group as FabricSelection).name = "Interface frame";
      canvas.add(group);
    }
    if (!(group instanceof fabric.Group)) return;
    const children = group.getObjects();
    let offset = 0;
    for (const child of children) {
      child.set({ left: direction === "horizontal" ? offset : 0, top: direction === "vertical" ? offset : 0 });
      offset += (direction === "horizontal" ? child.getScaledWidth() : child.getScaledHeight()) + gridRef.current;
      child.setCoords();
    }
    group.triggerLayout(); group.setCoords(); canvas.setActiveObject(group); canvas.requestRenderAll(); writeHistory(); refreshSelection();
  };
  const moveIntoFrame = async (frameId: string) => {
    const canvas = canvasRef.current, object = canvas?.getActiveObject();
    const fabric = await import("fabric");
    const frame = canvas?.getObjects().find(item => (item as FabricSelection).id === frameId);
    if (!canvas || !object || !frame || object === frame || !(frame instanceof fabric.Group) || object instanceof fabric.ActiveSelection) return;
    canvas.discardActiveObject();
    canvas.remove(object);
    frame.add(object);
    frame.setCoords(); canvas.setActiveObject(frame); canvas.requestRenderAll(); writeHistory(); refreshSelection();
  };
  const extractFromFrame = async (index: number) => {
    const canvas = canvasRef.current, frame = canvas?.getActiveObject();
    const fabric = await import("fabric");
    if (!canvas || !(frame instanceof fabric.Group)) return;
    const child = frame.getObjects()[index];
    if (!child) return;
    canvas.discardActiveObject(); frame.remove(child); canvas.add(child);
    child.setCoords(); canvas.setActiveObject(child); canvas.requestRenderAll(); writeHistory(); refreshSelection();
  };
  const makeFrame = async () => {
    const canvas = canvasRef.current, object = canvas?.getActiveObject();
    const fabric = await import("fabric");
    if (!canvas || !object || object instanceof fabric.ActiveSelection) return;
    canvas.discardActiveObject(); canvas.remove(object);
    const frame = new fabric.Group([object], { objectCaching: false });
    (frame as FabricSelection).id = crypto.randomUUID(); (frame as FabricSelection).name = "Interface frame";
    canvas.add(frame); canvas.setActiveObject(frame); canvas.requestRenderAll(); writeHistory(); refreshSelection();
  };
  const groupSelection = () => { const canvas = canvasRef.current; const active = canvas?.getActiveObject() as (FabricSelection & { toGroup?: () => FabricObject; toActiveSelection?: () => FabricObject }) | undefined; if (!canvas || !active) return; if (active.type === "activeSelection") active.toGroup?.(); else if (active.type === "group") active.toActiveSelection?.(); canvas.requestRenderAll(); writeHistory(); refreshSelection(); };

  return (
    <section className="vector-studio" aria-label="Vector Studio workspace">
      <header className="vector-projectbar">
        <div className="vector-project-identity"><strong>{variant === "ui" ? "UI Designer" : "Vector Studio"}</strong><input aria-label="Design name" value={project.title} onChange={(event) => { const title = event.target.value; documentRef.current = { ...documentRef.current, title }; setProject(documentRef.current); scheduleSave(); }} /> <span role="status" className={`vector-save-state is-${saveState}`}>{saveState === "saved" ? "Saved" : saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Opening…"}</span></div>
        <div className="vector-project-actions"><button type="button" title="New design" aria-label="New design" onClick={() => void newProject()}><FilePlus2 size={16}/></button><select aria-label="Saved designs" value={project.id} onChange={(event) => void openProject(event.target.value)}><option value={project.id}>{project.title}</option>{projects.filter((item) => item.id !== project.id).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><button type="button" title="Import SVG" aria-label="Import SVG" onClick={() => importInput.current?.click()}><Upload size={16}/></button><button type="button" title="Open project file" aria-label="Open project file" onClick={() => openInput.current?.click()}><FolderOpen size={16}/></button><button type="button" title="Export project" aria-label="Export project" onClick={exportDocument}><Download size={16}/><span>Project</span></button><button type="button" title="Export SVG" aria-label="Export SVG" onClick={exportSvg}><Download size={16}/><span>SVG</span></button><button type="button" title="Export PNG" aria-label="Export PNG" onClick={exportPng}><Download size={16}/><span>PNG</span></button><input ref={importInput} type="file" accept="image/svg+xml,.svg" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importSvg(file); event.currentTarget.value = ""; }}/><input ref={openInput} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importDocument(file); event.currentTarget.value = ""; }}/></div>
      </header>
      <div className="vector-toolbar" role="toolbar" aria-label={variant === "ui" ? "UI design components" : "Vector tools"}>
        <div className="vector-tool-group">{variant === "ui" ? <>{(["Desktop", "Tablet", "Mobile"] as const).map((preset) => <button type="button" key={preset} disabled={saveState === "loading"} onClick={() => void addArtboard(preset)}>{preset} frame</button>)}{(["heading", "button", "input", "card", "image"] as const).map((kind) => <button type="button" key={kind} disabled={saveState === "loading"} onClick={() => void addUiComponent(kind)}>+ {kind}</button>)}</> : (["select", "pan", "rect", "ellipse", "triangle", "line", "arrow", "text", "freehand"] as EditorTool[]).map((item) => { const Icon = item === "select" ? MousePointer2 : item === "pan" ? Hand : item === "rect" ? Square : item === "ellipse" ? Circle : item === "triangle" ? BoxSelect : item === "line" || item === "arrow" ? Minus : item === "text" ? Type : WandSparkles; return <button type="button" key={item} disabled={saveState === "loading"} className={tool === item ? "is-active" : ""} aria-pressed={tool === item} title={TOOL_LABELS[item]} aria-label={TOOL_LABELS[item]} onClick={() => { setTool(item); if (!["select", "pan", "freehand"].includes(item)) void addObject(item as Exclude<EditorTool,"select"|"pan"|"freehand">); }}><Icon size={16}/><span>{TOOL_LABELS[item]}</span></button>; })}</div>
        <div className="vector-tool-group vector-tool-secondary"><button type="button" disabled={historyRef.current.length < 2} aria-label="Undo" title="Undo (Ctrl/Cmd+Z)" onClick={() => void undo()}><Undo2 size={16}/></button><button type="button" disabled={!futureRef.current.length} aria-label="Redo" title="Redo (Ctrl/Cmd+Shift+Z)" onClick={() => void redo()}><Redo2 size={16}/></button><button type="button" aria-label="Duplicate selection" title="Duplicate selection" onClick={() => void duplicateSelection()}><Copy size={16}/></button><button type="button" aria-label="Group or ungroup selection" title="Group or ungroup" onClick={groupSelection}><Group size={16}/></button><button type="button" aria-label="Move forward" title="Move forward" onClick={() => reorderLayer("up")}><ArrowUp size={16}/></button><button type="button" aria-label="Move backward" title="Move backward" onClick={() => reorderLayer("down")}><ArrowDown size={16}/></button><button type="button" className={snapToGrid ? "is-active" : ""} aria-pressed={snapToGrid} onClick={() => setSnapToGrid((value) => !value)}>Snap</button><input aria-label="Grid spacing" type="number" min={1} max={100} value={gridSize} onChange={event => setGridSize(Math.max(1, Math.min(100, Number(event.target.value) || 1)))}/><button type="button" aria-label="Zoom out" onClick={() => { const next = Math.max(.2, zoom - .1); canvasRef.current?.setZoom(next); setZoom(next); }}><Minus size={16}/></button><span className="vector-zoom-label">{Math.round(zoom * 100)}%</span><button type="button" aria-label="Zoom in" onClick={() => { const next = Math.min(4, zoom + .1); canvasRef.current?.setZoom(next); setZoom(next); }}><Plus size={16}/></button><button type="button" aria-label="Delete selected objects" title="Delete" onClick={removeSelection}><Trash2 size={16}/></button></div>
      </div>
      {notice && <div className="vector-notice" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice("")}>Dismiss</button></div>}
      <div className="vector-workspace">
        <aside className="vector-panel vector-layers-panel" aria-label="Layers"><div className="vector-panel-heading"><strong>Layers</strong><span>{layers.length}</span></div><div className="vector-layer-list">{[...layers].reverse().map((layer) => <button type="button" key={layer.id ?? layer.name} className={selected?.id === layer.id ? "is-selected" : ""} onClick={() => setLayerSelection(layer)}><span className="vector-layer-glyph">◇</span><span>{layer.name ?? layer.type}</span></button>)}{layers.length === 0 && <p>Draw a shape to start your design.</p>}</div></aside>
        <div className="vector-canvas-area"><div className="vector-canvas-host" ref={canvasHost}><canvas ref={canvasElement} aria-label="Vector design canvas"/></div></div>
        <aside className="vector-panel vector-inspector" aria-label="Properties"><div className="vector-panel-heading"><strong>Properties</strong></div>{variant === "ui" && selected?.name?.startsWith("[ui] ") && <div className="vector-inspector-fields"><label>Component text<textarea aria-label="Component text" rows={3} value={uiTextObject?.text ?? ""} onChange={(event) => updateUiText(event.target.value)}/></label>{uiSurfaceObject && <label>Surface color<input aria-label="Surface color" type="color" value={typeof uiSurfaceObject.fill === "string" && /^#[\da-f]{6}$/i.test(uiSurfaceObject.fill) ? uiSurfaceObject.fill : "#ffffff"} onChange={(event) => updateUiSurface(event.target.value)}/></label>}</div>}{selected ? <div className="vector-inspector-fields">{selected.type !== "activeSelection" && <label>Layer name<input aria-label="Layer name" maxLength={120} value={selected.name ?? ""} onChange={event => updateSelected("name", event.target.value)}/></label>}<label>Fill<input aria-label="Fill color" type="color" value={typeof selected.fill === "string" && /^#[\da-f]{6}$/i.test(selected.fill) ? selected.fill : "#ffffff"} onChange={(event) => updateSelected("fill", event.target.value)}/></label><label>Stroke<input aria-label="Stroke color" type="color" value={typeof selected.stroke === "string" && /^#[\da-f]{6}$/i.test(selected.stroke) ? selected.stroke : "#263f59"} onChange={(event) => updateSelected("stroke", event.target.value)}/></label><label>Stroke width<input aria-label="Stroke width" type="number" min="0" max="30" value={selected.strokeWidth ?? 0} onChange={(event) => updateSelected("strokeWidth", Number(event.target.value))}/></label><label>Opacity<input aria-label="Opacity" type="range" min="0" max="1" step="0.05" value={selected.opacity ?? 1} onChange={(event) => updateSelected("opacity", Number(event.target.value))}/></label><label>X<input aria-label="Object X" type="number" value={Math.round(selected.left ?? 0)} onChange={(event) => updateSelected("left", Number(event.target.value))}/></label><label>Y<input aria-label="Object Y" type="number" value={Math.round(selected.top ?? 0)} onChange={(event) => updateSelected("top", Number(event.target.value))}/></label></div> : <p className="vector-inspector-empty">Select an object to edit its appearance and position.</p>}
          {selected?.type === "path" && <div className="vector-layer-controls"><button type="button" onClick={() => void togglePathEditing()}>{editingPath ? "Finish node editing" : "Edit path nodes"}</button><button type="button" onClick={() => void closePath()}>Toggle closed path</button></div>}
          {variant === "ui" && selected && selected.type !== "activeSelection" && <div className="vector-layer-controls">
            <button type="button" onClick={() => void makeFrame()}>Wrap in frame</button>
            {layers.some(layer => layer.name === "Interface frame" && layer.id !== selected.id) && <label>Move into frame
              <select aria-label="Move into frame" value="" onChange={event => void moveIntoFrame(event.target.value)}>
                <option value="" disabled>Choose frame</option>
                {layers.filter(layer => layer.name === "Interface frame" && layer.id !== selected.id).map(layer => <option key={layer.id} value={layer.id}>{layer.name} · {layer.id?.slice(0, 6)}</option>)}
              </select>
            </label>}
            {selected.name === "Interface frame" && uiChildren.length > 0 && <label>Extract child
              <select aria-label="Extract frame child" value="" onChange={event => void extractFromFrame(Number(event.target.value))}>
                <option value="" disabled>Choose child</option>
                {uiChildren.map((child, i) => <option key={i} value={i}>{child.name ?? child.type} {i + 1}</option>)}
              </select>
            </label>}
          </div>}
          {variant === "ui" && selected && ["group", "activeSelection"].includes(selected.type) && <div className="vector-layer-controls"><button type="button" onClick={() => void duplicateSelection()}>Duplicate component</button><button type="button" onClick={() => void arrangeFrame("horizontal")}>Horizontal layout</button><button type="button" onClick={() => void arrangeFrame("vertical")}>Vertical layout</button></div>}
          {variant === "ui" && selected?.type === "group" && <div className="vector-layer-controls">
            {selected.componentRole === "master" ? <><button type="button" onClick={() => void insertComponent()}>Insert instance</button>
              <button type="button" onClick={() => void syncComponent()}>Update instances</button></> :
              selected.componentRole === "instance" ? <span>Linked component instance</span> :
                <button type="button" onClick={defineComponent}>Create reusable component</button>}
          </div>}
          {selected?.type === "activeSelection" && <button type="button" onClick={groupSelection}><Group size={15}/> Group selection</button>}
          {selected?.type === "group" && <button type="button" onClick={groupSelection}><Ungroup size={15}/> Ungroup</button>}
          {selected && <div className="vector-layer-controls"><button type="button" onClick={() => reorderLayer("up")}><ArrowUp size={14}/> Forward</button><button type="button" onClick={() => reorderLayer("down")}><ArrowDown size={14}/> Backward</button><button type="button" onClick={removeSelection}><Trash2 size={14}/> Delete</button></div>}
        </aside>
      </div>
      <footer className="vector-statusbar"><span>{variant === "ui" ? "UI components" : `${TOOL_LABELS[tool]} tool`}</span><span>{selected ? `${selected.name ?? selected.type} selected` : "No selection"}</span><span>Scroll to zoom · Space/Alt drag to pan · Delete to remove</span><span>{variant === "ui" ? "Interface artboards" : "Vector canvas"}</span></footer>
    </section>
  );
}
