"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppWindow, Download, DoorOpen, FilePlus2, Grid2X2, Maximize2, MoveDown, MoveLeft, MoveRight, MoveUp, Printer, RotateCw, Ruler, Save, Trash2, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { detectFloorRooms, validPartition } from "./floorPlanRooms";
import { addFurniture, createFloorPlan, editOpening, FURNITURE_PRESETS, moveFurniture, roomArea, validateFloorPlan, type FloorPlanDocument, type FloorPlanOpening, type FurnitureKind, type OpeningKind, type WallSide } from "./floorPlanModel";
import { listFloorPlans, loadFloorPlan, saveFloorPlan, type SavedFloorPlan } from "./floorPlanStorage";
import "./floorPlanStudio.css";

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 700;

function downloadText(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function formatMeasure(meters: number, unit: "m" | "ft") {
  const value = unit === "m" ? meters : meters * 3.280839895;
  return `${value.toFixed(2)} ${unit}`;
}

export function FloorPlanUtility() {
  const [plan, setPlan] = useState<FloorPlanDocument | null>(null);
  const [savedPlans, setSavedPlans] = useState<SavedFloorPlan[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedOpening, setSelectedOpening] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"loading" | "saving" | "saved" | "error">("loading");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [openingSide, setOpeningSide] = useState<WallSide>("north");
  const [drawingWall, setDrawingWall] = useState(false);
  const [wallStart, setWallStart] = useState<{ x: number; y: number } | null>(null);
  const [wallPreview, setWallPreview] = useState<{ x: number; y: number } | null>(null);
  const [wallPoints, setWallPoints] = useState({ x1: 0, y1: 0, x2: 0, y2: 1 });
  const [zoom, setZoom] = useState(1);
  const [viewPan, setViewPan] = useState({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const planRef = useRef<FloorPlanDocument | null>(null);

  const updatePlan = useCallback((update: (current: FloorPlanDocument) => FloorPlanDocument) => {
    setPlan(current => {
      if (!current) return current;
      const next = update(current);
      planRef.current = next;
      setSaveState("saving");
      return next;
    });
  }, []);

  const refreshSavedPlans = useCallback(async () => {
    setSavedPlans(await listFloorPlans());
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const projects = await listFloorPlans();
        if (!active) return;
        setSavedPlans(projects);
        const initial = projects[0]?.document ?? createFloorPlan();
        planRef.current = initial;
        setPlan(initial);
        if (!projects.length) await saveFloorPlan(initial);
        if (!active) return;
        setSaveState("saved");
      } catch (cause) {
        if (active) { setError(cause instanceof Error ? cause.message : "Could not open floor plan storage."); setSaveState("error"); }
      }
    })();
    return () => { active = false; if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, []);

  useEffect(() => {
    if (!plan || saveState === "loading") return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveFloorPlan(plan).then(async () => {
        await refreshSavedPlans();
        setSaveState("saved");
        setError("");
      }).catch(cause => {
        setSaveState("error");
        setError(cause instanceof Error ? cause.message : "Could not save this floor plan. Export a copy before closing.");
      });
    }, 220);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [plan, saveState, refreshSavedPlans]);

  const scale = useMemo(() => {
    if (!plan) return 80;
    return Math.min(90, 700 / plan.roomWidth, 490 / plan.roomDepth);
  }, [plan]);
  const geometry = useMemo(() => {
    if (!plan) return null;
    const width = plan.roomWidth * scale;
    const height = plan.roomDepth * scale;
    return { x: (VIEW_WIDTH - width) / 2, y: (VIEW_HEIGHT - height) / 2, width, height, wall: Math.max(7, plan.wallThickness * scale) };
  }, [plan, scale]);
  const chosenItem = plan?.furniture.find(item => item.id === selected) ?? null;
  const chosenOpening = plan?.openings.find(item => item.id === selectedOpening) ?? null;
  const viewWidth = VIEW_WIDTH / zoom;
  const viewHeight = VIEW_HEIGHT / zoom;
  const maxPanX = (VIEW_WIDTH - viewWidth) / 2;
  const maxPanY = (VIEW_HEIGHT - viewHeight) / 2;
  const viewX = maxPanX + Math.max(-maxPanX, Math.min(maxPanX, viewPan.x));
  const viewY = maxPanY + Math.max(-maxPanY, Math.min(maxPanY, viewPan.y));

  const setDimension = (key: "roomWidth" | "roomDepth", value: number) => {
    if (!plan || !Number.isFinite(value)) return;
    const newValue = Math.max(1, Math.min(100, value));
    updatePlan(current => ({
      ...current,
      [key]: newValue,
      furniture: current.furniture.map(item => ({
        ...item,
        x: Math.min(item.x, Math.max(0, (key === "roomWidth" ? newValue : current.roomWidth) - item.width)),
        y: Math.min(item.y, Math.max(0, (key === "roomDepth" ? newValue : current.roomDepth) - item.depth)),
      })),
      updatedAt: new Date().toISOString(),
    }));
  };

  const addOpening = (kind: OpeningKind, side: WallSide) => {
    if (!plan) return;
    const wallLength = side === "north" || side === "south" ? plan.roomWidth : plan.roomDepth;
    const width = Math.min(kind === "door" ? 0.9 : 1.2, wallLength);
    const lastOffset = Math.max(0, wallLength - width);
    const candidates = Array.from({ length: Math.floor(lastOffset / plan.grid) + 1 }, (_, index) => Math.min(lastOffset, index * plan.grid));
    const offset = candidates.find(candidate => plan.openings.filter(item => item.side === side).every(item => candidate + width <= item.offset || candidate >= item.offset + item.width));
    if (offset === undefined) { setError(`There is no open ${formatMeasure(width, plan.unit)} space on the ${side} wall.`); return; }
    const opening: FloorPlanOpening = { id: crypto.randomUUID(), kind, side, offset, width };
    updatePlan(current => ({ ...current, openings: [...current.openings, opening], updatedAt: new Date().toISOString() }));
    setMessage(`${kind === "door" ? "Door" : "Window"} added to the ${side} wall.`);
  };

  const addPartition = (orientation: "horizontal" | "vertical") => {
    updatePlan(current => ({
      ...current,
      interiorWalls: [...current.interiorWalls, { id: crypto.randomUUID(), orientation, offset: orientation === "vertical" ? current.roomWidth / 2 : current.roomDepth / 2 }],
      updatedAt: new Date().toISOString(),
    }));
  };

  const changeOpening = (id: string, patch: Partial<Pick<FloorPlanOpening, "offset" | "width">>) => {
    if (!plan) return;
    try {
      const next = editOpening(plan, id, patch);
      if (next === plan) return;
      planRef.current = next;
      setPlan(next);
      setSaveState("saving");
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this opening.");
    }
  };

  const createProject = async () => {
    const next = createFloorPlan(`Floor plan ${savedPlans.length + 1}`);
    planRef.current = next;
    setPlan(next);
    setSelected(null);
    setMessage("New floor plan created.");
  };

  const openProject = async (id: string) => {
    const record = await loadFloorPlan(id);
    if (!record) return;
    planRef.current = record.document;
    setPlan(record.document);
    setSelected(null);
    setMessage(`Opened ${record.title}.`);
  };

  const exportProject = () => {
    if (!plan) return;
    downloadText(`${plan.title.trim().replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "floor-plan"}.lycium-floorplan.json`, JSON.stringify(plan, null, 2), "application/json");
  };

  const exportSvg = () => {
    if (!svgRef.current) return;
    const copy = svgRef.current.cloneNode(true) as SVGSVGElement;
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", "1200");
    copy.setAttribute("height", "840");
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = ":root{--floor-wall-fill:#334b63}.floor-dimension-label{font:600 14px system-ui,sans-serif;fill:#42566b}.floor-plan-furniture rect{fill:#dce9f8;stroke:#4d78a6;stroke-width:2}.floor-plan-furniture text{font:600 11px system-ui,sans-serif;fill:#263d53}";
    copy.prepend(style);
    downloadText(`${plan?.title ?? "floor-plan"}.svg`, new XMLSerializer().serializeToString(copy), "image/svg+xml");
  };

  const importProject = async (file: File) => {
    try {
      if (file.size > 2_000_000) throw new Error("Floor plan imports are limited to 2 MB.");
      const imported = validateFloorPlan(JSON.parse(await file.text()));
      const next = { ...imported, id: crypto.randomUUID(), updatedAt: new Date().toISOString() };
      planRef.current = next;
      setPlan(next);
      setSelected(null);
      setMessage(`Imported ${next.title}.`);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This floor plan could not be imported.");
    }
  };

  const getSvgPoint = (event: { clientX: number; clientY: number }) => {
    if (!svgRef.current) return null;
    const transform = svgRef.current.getScreenCTM()?.inverse();
    if (!transform) return null;
    const point = svgRef.current.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(transform);
  };

  const wallPoint = (event: { clientX: number; clientY: number }) => {
    const local = getSvgPoint(event);
    if (!local || !geometry || !plan) return null;
    const snap = (value: number, max: number) => Math.max(0, Math.min(max, Number((Math.round(value / plan.grid) * plan.grid).toFixed(4))));
    const x = (local.x - geometry.x) / scale, y = (local.y - geometry.y) / scale;
    if (x < 0 || y < 0 || x > plan.roomWidth || y > plan.roomDepth) return null;
    return { x: snap(x, plan.roomWidth), y: snap(y, plan.roomDepth) };
  };
  const orthogonalPoint = (start: { x: number; y: number }, point: { x: number; y: number }) =>
    Math.abs(point.x - start.x) >= Math.abs(point.y - start.y) ? { x: point.x, y: start.y } : { x: start.x, y: point.y };
  const drawWallPoint = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drawingWall) return;
    const point = wallPoint(event);
    if (!point) return;
    if (!wallStart) { setWallStart(point); setWallPreview(point); return; }
    const end = orthogonalPoint(wallStart, point);
    const wall = { id: crypto.randomUUID(), x1: wallStart.x, y1: wallStart.y, x2: end.x, y2: end.y };
    if (!validPartition(wall, plan!.roomWidth, plan!.roomDepth)) return;
    updatePlan(current => ({ ...current, partitions: [...(current.partitions ?? []), wall], updatedAt: new Date().toISOString() }));
    setWallStart(end); setWallPreview(end);
  };

  const moveSelected = (event: React.PointerEvent<SVGSVGElement>) => {
    if (drawingWall && wallStart) {
      const point = wallPoint(event);
      if (point) setWallPreview(orthogonalPoint(wallStart, point));
      return;
    }
    const drag = dragRef.current;
    if (!drag || !svgRef.current || !geometry) return;
    const local = getSvgPoint(event);
    if (!local) return;
    const x = (local.x - geometry.x) / scale - drag.dx;
    const y = (local.y - geometry.y) / scale - drag.dy;
    updatePlan(current => ({
      ...current,
      furniture: current.furniture.map(item => item.id === drag.id ? {
        ...item,
        x: Math.max(0, Math.min(current.roomWidth - item.width, Math.round(x / current.grid) * current.grid)),
        y: Math.max(0, Math.min(current.roomDepth - item.depth, Math.round(y / current.grid) * current.grid)),
      } : item),
      updatedAt: new Date().toISOString(),
    }));
  };

  if (!plan || !geometry) return <div className="floor-plan-loading" role="status">{saveState === "error" ? error : "Opening saved floor plans…"}</div>;

  const renderOpening = (opening: FloorPlanOpening) => {
    const side = opening.side;
    const along = side === "north" || side === "south";
    const x = along ? geometry.x + opening.offset * scale : side === "west" ? geometry.x : geometry.x + geometry.width;
    const y = along ? side === "north" ? geometry.y : geometry.y + geometry.height : geometry.y + opening.offset * scale;
    const length = opening.width * scale;
    const horizontal = side === "north" || side === "south";
    const x2 = horizontal ? x + length : x;
    const y2 = horizontal ? y : y + length;
    if (opening.kind === "window") return <g key={opening.id} className={selectedOpening === opening.id ? "floor-opening-selected" : ""} aria-label={`Window on ${side} wall`} onClick={() => setSelectedOpening(opening.id)}><line x1={x} y1={y} x2={x2} y2={y2} stroke="var(--floor-wall-fill)" strokeWidth={geometry.wall + 3}/><line x1={x} y1={y} x2={x2} y2={y2} stroke="#48a6cd" strokeWidth="4"/><line x1={x} y1={y - 3} x2={x2} y2={y2 - (horizontal ? 3 : 0)} stroke="#48a6cd" strokeWidth="1.5"/></g>;
    const inward = side === "north" || side === "west" ? 1 : -1;
    const hingeX = horizontal ? (side === "south" ? x2 : x) : x;
    const hingeY = horizontal ? y : (side === "east" ? y2 : y);
    const leafX = horizontal ? hingeX : hingeX + inward * length;
    const leafY = horizontal ? hingeY + inward * length : hingeY;
    const arcPath = horizontal
      ? `M ${hingeX} ${hingeY + inward * length} A ${length} ${length} 0 0 ${inward > 0 ? 1 : 0} ${hingeX + (side === "south" ? -length : length)} ${hingeY}`
      : `M ${hingeX + inward * length} ${hingeY} A ${length} ${length} 0 0 ${inward > 0 ? 0 : 1} ${hingeX} ${hingeY + (side === "east" ? -length : length)}`;
    return <g key={opening.id} className={selectedOpening === opening.id ? "floor-opening-selected" : ""} aria-label={`Door on ${side} wall`} onClick={() => setSelectedOpening(opening.id)}><line x1={x} y1={y} x2={x2} y2={y2} stroke="var(--floor-wall-fill)" strokeWidth={geometry.wall + 3}/><line x1={hingeX} y1={hingeY} x2={leafX} y2={leafY} stroke="#986c4c" strokeWidth="3"/><path d={arcPath} fill="none" stroke="#986c4c" strokeWidth="1.5" strokeDasharray="4 3"/></g>;
  };

  return <div className="floor-plan-studio">
    <header className="floor-plan-toolbar">
      <label className="floor-plan-name"><span>Plan</span><input aria-label="Floor plan name" value={plan.title} onChange={event => updatePlan(current => ({ ...current, title: event.target.value, updatedAt: new Date().toISOString() }))}/></label>
      <select aria-label="Saved floor plans" value={plan.id} onChange={event => void openProject(event.target.value)}>{savedPlans.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
      <button type="button" onClick={() => void createProject()} title="New floor plan" aria-label="New floor plan"><FilePlus2 size={16}/><span>New</span></button>
      <button type="button" onClick={() => fileRef.current?.click()} title="Import floor plan" aria-label="Import floor plan"><Upload size={16}/><span>Import</span></button>
      <button type="button" onClick={exportProject} title="Export editable plan" aria-label="Export editable plan"><Download size={16}/><span>Project</span></button>
      <button type="button" onClick={exportSvg} title="Export SVG plan" aria-label="Export SVG plan"><Download size={16}/><span>SVG</span></button>
      <button type="button" onClick={() => window.print()} title="Print floor plan" aria-label="Print floor plan"><Printer size={16}/></button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={event => { const file = event.target.files?.[0]; if (file) void importProject(file); event.currentTarget.value = ""; }}/>
    </header>
    <div className="floor-plan-workspace">
      <aside className="floor-plan-sidebar" aria-label="Floor plan tools">
        <div className="floor-plan-panel-title"><Grid2X2 size={16}/> Room and objects</div>
        <label>Width ({plan.unit})<input aria-label="Room width" type="number" min="1" max="100" step="0.1" value={Number((plan.unit === "m" ? plan.roomWidth : plan.roomWidth * 3.280839895).toFixed(2))} onChange={event => setDimension("roomWidth", plan.unit === "m" ? Number(event.target.value) : Number(event.target.value) / 3.280839895)}/></label>
        <label>Depth ({plan.unit})<input aria-label="Room depth" type="number" min="1" max="100" step="0.1" value={Number((plan.unit === "m" ? plan.roomDepth : plan.roomDepth * 3.280839895).toFixed(2))} onChange={event => setDimension("roomDepth", plan.unit === "m" ? Number(event.target.value) : Number(event.target.value) / 3.280839895)}/></label>
        <label>Units<select aria-label="Measurement units" value={plan.unit} onChange={event => updatePlan(current => ({ ...current, unit: event.target.value as "m" | "ft", updatedAt: new Date().toISOString() }))}><option value="m">Meters</option><option value="ft">Feet</option></select></label>
        <label>Grid ({plan.unit})<input aria-label="Grid size" type="number" min="0.05" max="1" step="0.05" value={Number((plan.unit === "m" ? plan.grid : plan.grid * 3.280839895).toFixed(2))} onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value) && value > 0) updatePlan(current => ({ ...current, grid: plan.unit === "m" ? value : value / 3.280839895, updatedAt: new Date().toISOString() })); }}/></label>
        <label>Wall thickness ({plan.unit})<input aria-label="Wall thickness" type="number" min="0.05" max="1" step="0.025" value={Number((plan.unit === "m" ? plan.wallThickness : plan.wallThickness * 3.280839895).toFixed(2))} onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value) && value > 0) updatePlan(current => ({ ...current, wallThickness: plan.unit === "m" ? value : value / 3.280839895, updatedAt: new Date().toISOString() })); }}/></label>
        <div className="floor-plan-area"><Ruler size={16}/><span><strong>{roomArea(plan).toFixed(2)} m²</strong><small>{(roomArea(plan) * 10.7639).toFixed(1)} ft² inside area</small></span></div>
        <div className="floor-plan-tool-section"><strong>Furniture</strong><div className="floor-plan-add-grid">{(Object.keys(FURNITURE_PRESETS) as FurnitureKind[]).map(kind => <button type="button" key={kind} onClick={() => updatePlan(current => addFurniture(current, kind))}>+ {FURNITURE_PRESETS[kind].label}</button>)}</div></div>
        <div className="floor-plan-tool-section"><strong>Walls and openings</strong><button type="button" aria-pressed={drawingWall} onClick={() => { setDrawingWall(value => !value); setWallStart(null); setWallPreview(null); }}>{drawingWall ? "Finish drawing walls" : "Draw connected walls"}</button>
          {drawingWall && <small>Click inside the room to start, then click to add horizontal or vertical segments.</small>}<button type="button" onClick={() => addPartition("vertical")}>+ Vertical partition</button><button type="button" onClick={() => addPartition("horizontal")}>+ Horizontal partition</button>
          <label>Wall side<select aria-label="Opening wall" value={openingSide} onChange={event => setOpeningSide(event.target.value as WallSide)}><option value="north">North</option><option value="east">East</option><option value="south">South</option><option value="west">West</option></select></label>
          <button type="button" onClick={() => addOpening("door", openingSide)}><DoorOpen size={15}/> Add door</button>
          <button type="button" onClick={() => addOpening("window", openingSide)}><AppWindow size={15}/> Add window</button>
        </div>
        <fieldset className="floor-plan-connected-walls">
          <legend>Connected wall · meters</legend>
          {(["x1","y1","x2","y2"] as const).map(key => <label key={key}>{key}<input type="number" min="0" step={plan.grid} value={wallPoints[key]} onChange={e => setWallPoints(p => ({ ...p, [key]: Number(e.target.value) }))}/></label>)}
          <button type="button" disabled={(plan.partitions?.length ?? 0) >= 60} onClick={() => {
            const wall = { id: crypto.randomUUID(), ...wallPoints };
            if (!validPartition(wall, plan.roomWidth, plan.roomDepth)) { setError("Use an in-bounds horizontal or vertical wall segment."); return; }
            setError(""); updatePlan(c => ({ ...c, partitions: [...(c.partitions ?? []), wall], updatedAt: new Date().toISOString() }));
          }}>Add wall segment</button>
          <p>{detectFloorRooms(plan).length} enclosed room regions</p>
          {detectFloorRooms(plan).map((room, i) => <small key={i}>Room {i + 1} · {(room.area * (plan.unit === "ft" ? 10.7639 : 1)).toFixed(2)} {plan.unit}² </small>)}
        </fieldset>
        <ul className="floor-plan-object-list" aria-label="Objects in this plan">
          {(plan.partitions ?? []).map((wall, i) => <li key={wall.id}><span>Wall segment {i + 1}</span><button type="button" aria-label={`Delete wall segment ${i + 1}`} onClick={() => updatePlan(c => ({ ...c, partitions: c.partitions?.filter(w => w.id !== wall.id), updatedAt: new Date().toISOString() }))}><Trash2 size={14}/></button></li>)}
          {plan.interiorWalls.map((wall, index) => <li key={wall.id}><span>{wall.orientation} partition {index + 1}</span><button type="button" aria-label={`Delete ${wall.orientation} partition ${index + 1}`} onClick={() => updatePlan(current => ({ ...current, interiorWalls: current.interiorWalls.filter(item => item.id !== wall.id), updatedAt: new Date().toISOString() }))}><Trash2 size={14}/></button></li>)}
          {plan.openings.map(opening => <li key={opening.id} className={selectedOpening === opening.id ? "is-selected" : ""}><button type="button" className="floor-plan-select-object" onClick={() => { setSelectedOpening(opening.id); setSelected(null); }}>{opening.kind} · {opening.side} · {formatMeasure(opening.width, plan.unit)}</button><button type="button" aria-label={`Delete ${opening.kind} ${opening.side}`} onClick={() => { updatePlan(current => ({ ...current, openings: current.openings.filter(item => item.id !== opening.id), updatedAt: new Date().toISOString() })); if (selectedOpening === opening.id) setSelectedOpening(null); }}><Trash2 size={14}/></button></li>)}
          {plan.furniture.map(item => <li key={item.id} className={selected === item.id ? "is-selected" : ""}><button type="button" className="floor-plan-select-object" onClick={() => setSelected(item.id)}>{item.label}</button><button type="button" aria-label={`Delete ${item.label}`} onClick={() => { updatePlan(current => ({ ...current, furniture: current.furniture.filter(candidate => candidate.id !== item.id), updatedAt: new Date().toISOString() })); if (selected === item.id) setSelected(null); }}><Trash2 size={14}/></button></li>)}
        </ul>
      </aside>
      <main className="floor-plan-canvas-area">
        <div className="floor-plan-canvas-heading"><div><h2>{plan.title}</h2><p>Drag furniture to arrange it. Dimensions snap to the selected grid.</p></div><div className="floor-plan-view-controls" aria-label="Canvas view controls"><button type="button" aria-label="Zoom out" title="Zoom out" disabled={zoom <= 0.5} onClick={() => setZoom(value => Math.max(0.5, Number((value - 0.25).toFixed(2))))}><ZoomOut size={15}/></button><span>{Math.round(zoom * 100)}%</span><button type="button" aria-label="Zoom in" title="Zoom in" disabled={zoom >= 2.5} onClick={() => setZoom(value => Math.min(2.5, Number((value + 0.25).toFixed(2))))}><ZoomIn size={15}/></button><button type="button" aria-label="Pan left" title="Pan left" disabled={viewPan.x <= -maxPanX} onClick={() => setViewPan(value => ({ ...value, x: Math.max(-maxPanX, value.x - 65) }))}><MoveLeft size={15}/></button><button type="button" aria-label="Pan right" title="Pan right" disabled={viewPan.x >= maxPanX} onClick={() => setViewPan(value => ({ ...value, x: Math.min(maxPanX, value.x + 65) }))}><MoveRight size={15}/></button><button type="button" aria-label="Pan up" title="Pan up" disabled={viewPan.y <= -maxPanY} onClick={() => setViewPan(value => ({ ...value, y: Math.max(-maxPanY, value.y - 65) }))}><MoveUp size={15}/></button><button type="button" aria-label="Pan down" title="Pan down" disabled={viewPan.y >= maxPanY} onClick={() => setViewPan(value => ({ ...value, y: Math.min(maxPanY, value.y + 65) }))}><MoveDown size={15}/></button><button type="button" aria-label="Center plan" title="Fit and center plan" onClick={() => { setZoom(1); setViewPan({ x: 0, y: 0 }); }}><Maximize2 size={15}/></button></div><span className={`floor-plan-save-state is-${saveState}`} role="status"><Save size={14}/>{saveState === "saved" ? "Saved" : saveState === "saving" ? "Saving…" : saveState === "loading" ? "Opening…" : "Save failed"}</span></div>
        {message && <p className="floor-plan-message" role="status">{message}</p>}{error && <p className="floor-plan-error" role="alert">{error}</p>}
        <div className="floor-plan-drawing-wrap">
          <svg ref={svgRef} className="floor-plan-drawing" viewBox={`${viewX} ${viewY} ${viewWidth} ${viewHeight}`} role="img" aria-label={`${plan.title}, ${formatMeasure(plan.roomWidth, plan.unit)} by ${formatMeasure(plan.roomDepth, plan.unit)}`} tabIndex={0} onKeyDown={event => { if (event.key === "Escape") { setDrawingWall(false); setWallStart(null); setWallPreview(null); } }} onPointerDown={drawWallPoint} onPointerMove={moveSelected} onPointerUp={() => { dragRef.current = null; }} onPointerCancel={() => { dragRef.current = null; }}>
            <defs><pattern id="floor-grid" width={plan.grid * scale} height={plan.grid * scale} patternUnits="userSpaceOnUse"><path d={`M ${plan.grid * scale} 0 L 0 0 0 ${plan.grid * scale}`} fill="none" stroke="#dce3ea" strokeWidth="1"/></pattern><pattern id="floor-grid-major" width={plan.grid * scale * 5} height={plan.grid * scale * 5} patternUnits="userSpaceOnUse"><path d={`M ${plan.grid * scale * 5} 0 L 0 0 0 ${plan.grid * scale * 5}`} fill="none" stroke="#c6d0da" strokeWidth="1.3"/></pattern></defs>
            <rect x="0" y="0" width={VIEW_WIDTH} height={VIEW_HEIGHT} fill="#f8fafc"/>
            <rect x={geometry.x} y={geometry.y} width={geometry.width} height={geometry.height} fill="#fff" stroke="var(--floor-wall-fill)" strokeWidth={geometry.wall} />
            <rect x={geometry.x} y={geometry.y} width={geometry.width} height={geometry.height} fill="url(#floor-grid)" pointerEvents="none"/>
            <rect x={geometry.x} y={geometry.y} width={geometry.width} height={geometry.height} fill="url(#floor-grid-major)" pointerEvents="none"/>
            {plan.interiorWalls.map(wall => <g key={wall.id}><line x1={wall.orientation === "vertical" ? geometry.x + wall.offset * scale : geometry.x} y1={wall.orientation === "horizontal" ? geometry.y + wall.offset * scale : geometry.y} x2={wall.orientation === "vertical" ? geometry.x + wall.offset * scale : geometry.x + geometry.width} y2={wall.orientation === "horizontal" ? geometry.y + wall.offset * scale : geometry.y + geometry.height} stroke="var(--floor-wall-fill)" strokeWidth={Math.max(4, geometry.wall * 0.65)}/><line x1={wall.orientation === "vertical" ? geometry.x + wall.offset * scale : geometry.x} y1={wall.orientation === "horizontal" ? geometry.y + wall.offset * scale : geometry.y} x2={wall.orientation === "vertical" ? geometry.x + wall.offset * scale : geometry.x + geometry.width} y2={wall.orientation === "horizontal" ? geometry.y + wall.offset * scale : geometry.y + geometry.height} stroke="#fff" strokeWidth="2" strokeDasharray="5 4"/></g>)}
            {(plan.partitions ?? []).map(w => <line key={w.id} x1={geometry.x + w.x1 * scale} y1={geometry.y + w.y1 * scale} x2={geometry.x + w.x2 * scale} y2={geometry.y + w.y2 * scale} stroke="var(--floor-wall-fill)" strokeWidth={geometry.wall}/>)}
            {plan.openings.map(renderOpening)}
            <text x={geometry.x + geometry.width / 2} y={geometry.y - 24} textAnchor="middle" className="floor-dimension-label">{formatMeasure(plan.roomWidth, plan.unit)}</text>
            <text x={geometry.x + geometry.width + 32} y={geometry.y + geometry.height / 2} textAnchor="middle" className="floor-dimension-label" transform={`rotate(90 ${geometry.x + geometry.width + 32} ${geometry.y + geometry.height / 2})`}>{formatMeasure(plan.roomDepth, plan.unit)}</text>
            {drawingWall && wallStart && wallPreview && <line pointerEvents="none" x1={geometry.x + wallStart.x * scale} y1={geometry.y + wallStart.y * scale} x2={geometry.x + wallPreview.x * scale} y2={geometry.y + wallPreview.y * scale} stroke="#2563eb" strokeWidth={geometry.wall} strokeDasharray="6 4"/>}
            {plan.furniture.map(item => <g key={item.id} transform={`translate(${geometry.x + item.x * scale} ${geometry.y + item.y * scale}) rotate(${item.rotation} ${item.width * scale / 2} ${item.depth * scale / 2})`} onPointerDown={event => { if (drawingWall) return; event.stopPropagation(); event.preventDefault(); const local = getSvgPoint(event); if (!local) return; dragRef.current = { id: item.id, dx: (local.x - geometry.x) / scale - item.x, dy: (local.y - geometry.y) / scale - item.y }; setSelected(item.id); svgRef.current?.setPointerCapture(event.pointerId); }} onClick={() => setSelected(item.id)} className={`floor-plan-furniture ${selected === item.id ? "is-selected" : ""}`} role="button" tabIndex={0} aria-label={`${item.label}, ${formatMeasure(item.width, plan.unit)} by ${formatMeasure(item.depth, plan.unit)}`} onKeyDown={event => { if (event.key === "Delete" || event.key === "Backspace") updatePlan(current => ({ ...current, furniture: current.furniture.filter(candidate => candidate.id !== item.id), updatedAt: new Date().toISOString() })); if (event.key === "r" || event.key === "R") updatePlan(current => ({ ...current, furniture: current.furniture.map(candidate => candidate.id === item.id ? { ...candidate, rotation: (candidate.rotation + 90) % 360 } : candidate), updatedAt: new Date().toISOString() })); if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(item.id); } const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]; if (delta) updatePlan(current => moveFurniture(current, item.id, item.x + delta[0] * current.grid, item.y + delta[1] * current.grid)); }}>
              <rect width={item.width * scale} height={item.depth * scale} rx="4"/>
              <text x={item.width * scale / 2} y={item.depth * scale / 2} textAnchor="middle" dominantBaseline="middle">{item.label}</text>
            </g>)}
          </svg>
        </div>
        {chosenOpening && <div className="floor-plan-selection floor-opening-properties" aria-label="Selected wall opening properties"><strong>{chosenOpening.kind === "door" ? "Door" : "Window"} · {chosenOpening.side} wall</strong><label>Position ({plan.unit})<input aria-label="Opening position" type="number" min="0" max={chosenOpening.side === "north" || chosenOpening.side === "south" ? plan.roomWidth : plan.roomDepth} step="0.05" value={Number((plan.unit === "m" ? chosenOpening.offset : chosenOpening.offset * 3.280839895).toFixed(2))} onChange={event => { const value = plan.unit === "m" ? Number(event.target.value) : Number(event.target.value) / 3.280839895; if (Number.isFinite(value)) changeOpening(chosenOpening.id, { offset: value }); }}/></label><label>Width ({plan.unit})<input aria-label="Opening width" type="number" min="0.2" step="0.05" value={Number((plan.unit === "m" ? chosenOpening.width : chosenOpening.width * 3.280839895).toFixed(2))} onChange={event => { const value = plan.unit === "m" ? Number(event.target.value) : Number(event.target.value) / 3.280839895; if (Number.isFinite(value) && value > 0) changeOpening(chosenOpening.id, { width: value }); }}/></label><span className="floor-opening-hint">Position is measured from the start of the selected wall. Openings cannot overlap.</span><button type="button" aria-label="Delete selected opening" onClick={() => { updatePlan(current => ({ ...current, openings: current.openings.filter(item => item.id !== chosenOpening.id), updatedAt: new Date().toISOString() })); setSelectedOpening(null); }}><Trash2 size={14}/> Remove</button></div>}
        {chosenItem && <div className="floor-plan-selection" aria-label="Selected furniture properties"><strong>{chosenItem.label}</strong><label>Width ({plan.unit})<input aria-label="Furniture width" type="number" min="0.2" step="0.05" value={Number((plan.unit === "m" ? chosenItem.width : chosenItem.width * 3.280839895).toFixed(2))} onChange={event => {
          const value = plan.unit === "m" ? Number(event.target.value) : Number(event.target.value) / 3.280839895;
          if (Number.isFinite(value) && value >= 0.2 && value <= 20) updatePlan(current => ({ ...current, furniture: current.furniture.map(item => item.id === chosenItem.id ? { ...item, width: Math.min(value, current.roomWidth - item.x) } : item), updatedAt: new Date().toISOString() }));
        }}/></label><label>Depth ({plan.unit})<input aria-label="Furniture depth" type="number" min="0.2" step="0.05" value={Number((plan.unit === "m" ? chosenItem.depth : chosenItem.depth * 3.280839895).toFixed(2))} onChange={event => { const value = plan.unit === "m" ? Number(event.target.value) : Number(event.target.value) / 3.280839895; if (Number.isFinite(value) && value >= 0.2 && value <= 20) updatePlan(current => ({ ...current, furniture: current.furniture.map(item => item.id === chosenItem.id ? { ...item, depth: Math.min(value, current.roomDepth - item.y) } : item), updatedAt: new Date().toISOString() })); }}/></label><button type="button" onClick={() => updatePlan(current => ({ ...current, furniture: current.furniture.map(item => item.id === chosenItem.id ? { ...item, rotation: (item.rotation + 90) % 360 } : item), updatedAt: new Date().toISOString() }))}><RotateCw size={15}/> Rotate 90°</button></div>}
        <footer className="floor-plan-status"><span>{plan.furniture.length} furniture items · {plan.openings.length} openings · {plan.interiorWalls.length} partitions</span><span>Room: {formatMeasure(plan.roomWidth, plan.unit)} × {formatMeasure(plan.roomDepth, plan.unit)} · area is an inside-dimension estimate</span></footer>
      </main>
    </div>
  </div>;
}
