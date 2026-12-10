"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type WheelEvent } from "react";
import { cleanMoleculeLayout, connectedAtomIds, moleculeDocumentWithHydrogenVisibility, type BondOrder, type MoleculeAssistanceConfig, type MoleculeDocument } from "./moleculeModel";
import { atomVisual, lonePairPositions, type MoleculeDisplayMode } from "./moleculeAppearance";
import { atomBondAvailability, atomElectronStatus, canSetBondOrder, defaultLonePairs } from "./moleculeChemistry";
import { snapBondPosition } from "./moleculeGeometry";
import { diffMolecules } from "./moleculeTransition";
import { canvasWheelAction, screenToWorld, zoomViewportFromWheel } from "../Sandbox/sandboxViewport";
import ScientificParticleShading from "../Sandbox/ScientificParticleShading";
import SandboxCanvasBackground from "../Sandbox/SandboxCanvasBackground";

export type MoleculeEditorTool = "select" | "pan" | "erase" | "atom" | "bond-1" | "bond-2" | "bond-3" | "lone-pair" | "charge-plus" | "charge-minus";
type Props = {
  document: MoleculeDocument; tool: MoleculeEditorTool; element: string; selectedAtomId: string | null; selectedBondId: string | null;
  showValidationOverlay?: boolean;
  showHydrogens?: boolean;
  zoom: number; pan: { x: number; y: number }; displayMode: MoleculeDisplayMode; readonly?: boolean; directBondOrder: BondOrder | null;
  assistance: MoleculeAssistanceConfig;
  transitionFrom?: MoleculeDocument | null;
  onChange: (document: MoleculeDocument) => void; onSelectAtom: (id: string | null) => void; onSelectBond: (id: string | null) => void;
  onPanChange: (pan: { x: number; y: number }) => void; onZoomChange:(zoom:number)=>void; onToolChange: (tool: MoleculeEditorTool) => void; onValidationMessage: (message: string) => void;
};

const nextId = (prefix: string, values: string[]) => `${prefix}${values.reduce((max, value) => Math.max(max, Number(value.replace(/\D/g, "")) || 0), 0) + 1}`;
const bondOffsets = (order: BondOrder) => order === 1 ? [0] : order === 2 ? [-4, 4] : [-7, 0, 7];

export default function MoleculeCanvas({ document, tool, element, selectedAtomId, selectedBondId, zoom, pan, displayMode, readonly = false, showValidationOverlay = false, showHydrogens = true, directBondOrder, assistance, transitionFrom, onChange, onSelectAtom, onSelectBond, onPanChange, onZoomChange, onToolChange, onValidationMessage }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [bondStart, setBondStart] = useState<string | null>(null);
  const [placementPreview, setPlacementPreview] = useState<{ x: number; y: number } | null>(null);
  const [dragOffset, setDragOffset] = useState<{ atomIds: string[]; dx: number; dy: number } | null>(null);
  const [bondPreview, setBondPreview] = useState<{ sourceId: string; x: number; y: number } | null>(null);
  const [snapAnimating, setSnapAnimating] = useState(false);
  const dragRef = useRef<{ atomIds?: string[]; x: number; y: number; panX: number; panY: number } | null>(null);
  const bondDragRef = useRef<{ sourceId: string; clientX: number; clientY: number; order: BondOrder; createOnEmpty: boolean } | null>(null);
  const snapFrameRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const [transitionProgress, setTransitionProgress] = useState(1);
  useEffect(() => {
    if (!transitionFrom || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setTransitionProgress(1); return; }
    setTransitionProgress(0); const started = performance.now(); let frame = 0;
    const tick = (now: number) => { const value = Math.min(1, (now - started) / 420); setTransitionProgress(value); if (value < 1) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [transitionFrom, document]);
  const point = (event: ReactPointerEvent<SVGSVGElement>) => {
    const bounds = svgRef.current!.getBoundingClientRect();
    const scale = Math.min(bounds.width / 800, bounds.height / 520);
    const offsetX = (bounds.width - 800 * scale) / 2, offsetY = (bounds.height - 520 * scale) / 2;
    const svgX = (event.clientX - bounds.left - offsetX) / scale;
    const svgY = (event.clientY - bounds.top - offsetY) / scale;
    return screenToWorld({ x: svgX, y: svgY }, { zoom, panX: pan.x, panY: pan.y }, { width: 800, height: 520 });
  };
  const mutateAtom = (id: string, update: (atom: MoleculeDocument["atoms"][number]) => MoleculeDocument["atoms"][number]) =>
    onChange({ ...document, atoms: document.atoms.map(atom => atom.id === id ? update(atom) : atom) });
  const snapOptions = (enabled: boolean) => ({ lengths: enabled && assistance.snapBondLengths, angles: enabled && assistance.snapBondAngles });
  const alignTargetComponent = (sourceId: string, targetId: string, targetPosition: { x: number; y: number }, targetElement: string, snapping: boolean) => {
    const target = document.atoms.find(atom => atom.id === targetId);
    const movingIds = connectedAtomIds(document, targetId);
    if (!target || movingIds.includes(sourceId)) return document;
    const snapped = snapBondPosition(document, sourceId, targetPosition, targetElement, snapOptions(snapping));
    const moving = new Set(movingIds), dx = snapped.x - target.x, dy = snapped.y - target.y;
    if (Math.abs(dx) < .01 && Math.abs(dy) < .01) return document;
    return { ...document, atoms: document.atoms.map(atom => moving.has(atom.id) ? { ...atom, x: atom.x + dx, y: atom.y + dy } : atom) };
  };
  const commitSnapped = (next: MoleculeDocument) => {
    if (snapFrameRef.current !== null) cancelAnimationFrame(snapFrameRef.current);
    if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    setSnapAnimating(true);
    snapFrameRef.current = requestAnimationFrame(() => {
      onChange(next);
      snapFrameRef.current = null;
      snapTimerRef.current = window.setTimeout(() => { setSnapAnimating(false); snapTimerRef.current = null; }, 240);
    });
  };
  useEffect(() => () => {
    if (snapFrameRef.current !== null) cancelAnimationFrame(snapFrameRef.current);
    if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
  }, []);
  useEffect(() => { if (tool !== "atom") setPlacementPreview(null); }, [tool]);
  useEffect(() => {
    if (!tool.startsWith("bond-") || (bondStart && !document.atoms.some(atom => atom.id === bondStart))) setBondStart(null);
  }, [bondStart, document.atoms, tool]);
  const removeAtom = (id: string) => onChange({ ...document, atoms: document.atoms.filter(atom => atom.id !== id), bonds: document.bonds.filter(bond => bond.source !== id && bond.target !== id) });
  const handleAtomDown = (event: ReactPointerEvent<SVGGElement>, id: string) => {
    event.stopPropagation();
    if (readonly) return;
    if (tool === "erase") { removeAtom(id); onSelectAtom(null); return; }
    if (tool === "lone-pair") { mutateAtom(id, atom => ({ ...atom, lonePairs: (atom.lonePairs + 1) % 5 })); return; }
    if (tool === "charge-plus" || tool === "charge-minus") { mutateAtom(id, atom => ({ ...atom, formalCharge: atom.formalCharge + (tool === "charge-plus" ? 1 : -1) })); return; }
    if (tool.startsWith("bond-")) {
      if (!bondStart) { setBondStart(id); onSelectAtom(id); bondDragRef.current = { sourceId: id, clientX: event.clientX, clientY: event.clientY, order: Number(tool.at(-1)) as BondOrder, createOnEmpty: true }; event.currentTarget.setPointerCapture(event.pointerId); return; }
      if (bondStart === id) { setBondStart(null); bondDragRef.current = null; setBondPreview(null); return; }
      const order = Number(tool.at(-1)) as BondOrder;
      const existing = document.bonds.find(bond => (bond.source === bondStart && bond.target === id) || (bond.target === bondStart && bond.source === id));
      if (assistance.enforceValenceCapacity && !canSetBondOrder(document, bondStart, id, order, existing?.id)) { onValidationMessage("That bond would exceed an atom's available valence."); setBondStart(null); bondDragRef.current = null; setBondPreview(null); return; }
      const aligned = existing ? document : alignTargetComponent(bondStart, id, document.atoms.find(atom => atom.id === id)!, document.atoms.find(atom => atom.id === id)!.element, !event.altKey);
      const next = existing
        ? { ...document, bonds: document.bonds.map(bond => bond.id === existing.id ? { ...bond, order } : bond) }
        : { ...aligned, bonds: [...aligned.bonds, { id: nextId("b", aligned.bonds.map(bond => bond.id)), source: bondStart, target: id, order }] };
      const assisted = assistance.autoCleanLayout ? cleanMoleculeLayout(next) : next;
      if (!existing && (aligned !== document || assistance.autoCleanLayout)) commitSnapped(assisted); else onChange(assisted);
      setBondStart(null); bondDragRef.current = null; setBondPreview(null); onSelectAtom(id); return;
    }
    onSelectAtom(id);
    onSelectBond(null);
    if (tool === "select") {
      const location = point(event as unknown as ReactPointerEvent<SVGSVGElement>);
      dragRef.current = { atomIds: connectedAtomIds(document, id), x: location.x, y: location.y, panX: 0, panY: 0 };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };
  const beginHandleBond = (event: ReactPointerEvent<SVGCircleElement>, sourceId: string) => {
    event.stopPropagation();
    const order = directBondOrder;
    if (readonly || order === null) return;
    const atom = document.atoms.find(item => item.id === sourceId);
    if (!atom) return;
    bondDragRef.current = { sourceId, clientX: event.clientX, clientY: event.clientY, order, createOnEmpty: false };
    setBondStart(sourceId);
    setBondPreview({ sourceId, x: atom.x, y: atom.y });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleBondDown = (event: ReactPointerEvent<SVGGElement>, id: string) => {
    event.stopPropagation();
    if (readonly) return;
    if (tool === "erase") { onChange({ ...document, bonds: document.bonds.filter(bond => bond.id !== id) }); onSelectBond(null); return; }
    if (tool === "select") { onSelectAtom(null); onSelectBond(id); }
  };
  const handleBackgroundDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (readonly && tool !== "pan") return;
    const location = point(event);
    if (tool === "atom") {
      const id = nextId("a", document.atoms.map(atom => atom.id));
      onChange({ ...document, atoms: [...document.atoms, { id, element, formalCharge: 0, lonePairs: assistance.initializeLonePairs ? defaultLonePairs(element) : 0, ...location }] });
      onSelectAtom(id);
      onSelectBond(null);
      setPlacementPreview(null);
      onToolChange("select");
    } else if (tool === "pan") {
      dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
      event.currentTarget.setPointerCapture(event.pointerId);
    } else { onSelectAtom(null); onSelectBond(null); setBondStart(null); }
  };
  const handleMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (tool === "atom") setPlacementPreview(point(event));
    if (bondDragRef.current) {
      const location = point(event);
      const source = document.atoms.find(atom => atom.id === bondDragRef.current?.sourceId);
      const snapped = source ? snapBondPosition(document, source.id, location, element, snapOptions(!event.altKey)) : location;
      if (Math.hypot(event.clientX - bondDragRef.current.clientX, event.clientY - bondDragRef.current.clientY) > 7) setBondPreview({ sourceId: bondDragRef.current.sourceId, ...snapped });
    }
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.atomIds) {
      const location = point(event);
      const dx = location.x - drag.x, dy = location.y - drag.y;
      setDragOffset({ atomIds: drag.atomIds, dx, dy });
    } else {
      const bounds = svgRef.current!.getBoundingClientRect();
      onPanChange({ x: drag.panX + (event.clientX - drag.x) * 800 / bounds.width, y: drag.panY + (event.clientY - drag.y) * 520 / bounds.height });
    }
  };
  const finishDrag = (event?: ReactPointerEvent<SVGSVGElement>, cancelled = false) => {
    if (!cancelled && event && bondDragRef.current && bondPreview) {
      const bondId = nextId("b", document.bonds.map(bond => bond.id));
      const order = bondDragRef.current.order;
      const release = point(event);
      const target = document.atoms.find(atom => atom.id !== bondDragRef.current?.sourceId && Math.hypot(atom.x - release.x, atom.y - release.y) <= atomVisual(atom.element, displayMode).radius + 12);
      if (target) {
        const existing = document.bonds.find(bond => (bond.source === bondDragRef.current?.sourceId && bond.target === target.id) || (bond.target === bondDragRef.current?.sourceId && bond.source === target.id));
        if (!assistance.enforceValenceCapacity || canSetBondOrder(document, bondDragRef.current.sourceId, target.id, order, existing?.id)) {
          const aligned = existing ? document : alignTargetComponent(bondDragRef.current.sourceId, target.id, target, target.element, !event.altKey);
          const next = existing ? { ...document, bonds: document.bonds.map(bond => bond.id === existing.id ? { ...bond, order } : bond) } : { ...aligned, bonds: [...aligned.bonds, { id: bondId, source: bondDragRef.current.sourceId, target: target.id, order }] };
          const assisted = assistance.autoCleanLayout ? cleanMoleculeLayout(next) : next;
          if (!existing && (aligned !== document || assistance.autoCleanLayout)) commitSnapped(assisted); else onChange(assisted);
          onSelectAtom(target.id);
        } else onValidationMessage("That bond would exceed an atom's available valence.");
      } else if (bondDragRef.current.createOnEmpty) {
        const id = nextId("a", document.atoms.map(atom => atom.id));
        const nextAtom = { id, element, formalCharge: 0, lonePairs: assistance.initializeLonePairs ? defaultLonePairs(element) : 0, x: bondPreview.x, y: bondPreview.y };
        const nextDocument = { ...document, atoms: [...document.atoms, nextAtom] };
        if (!assistance.enforceValenceCapacity || canSetBondOrder(nextDocument, bondDragRef.current.sourceId, id, order)) {
          const next = { ...nextDocument, bonds: [...document.bonds, { id: bondId, source: bondDragRef.current.sourceId, target: id, order }] };
          onChange(assistance.autoCleanLayout ? cleanMoleculeLayout(next) : next);
          onSelectAtom(id);
        } else onValidationMessage("That bond would exceed an atom's available valence.");
      }
      onSelectBond(null); setBondStart(null);
    }
    bondDragRef.current = null;
    setBondPreview(null);
    const drag = dragRef.current;
    if (drag?.atomIds && dragOffset && (dragOffset.dx || dragOffset.dy)) {
      const moving = new Set(drag.atomIds);
      onChange({ ...document, atoms: document.atoms.map(atom => moving.has(atom.id) ? { ...atom, x: atom.x + dragOffset.dx, y: atom.y + dragOffset.dy } : atom) });
    }
    dragRef.current = null;
    setDragOffset(null);
  };
  const renderDocument = moleculeDocumentWithHydrogenVisibility(document, showHydrogens);
  const hiddenHydrogenIds = new Set(
    document.atoms
      .filter(atom => !showHydrogens && atom.element === "H" && document.atoms.length > 1)
      .map(atom => atom.id),
  );
  const renderedBondDocument = hiddenHydrogenIds.size
    ? { ...document, bonds: document.bonds.filter(bond => !hiddenHydrogenIds.has(bond.source) && !hiddenHydrogenIds.has(bond.target)) }
    : document;
  const position = (atom: MoleculeDocument["atoms"][number]) => dragOffset?.atomIds.includes(atom.id) ? { x: atom.x + dragOffset.dx, y: atom.y + dragOffset.dy } : atom;
  const transition = transitionFrom && transitionProgress < 1 ? diffMolecules(transitionFrom, document) : null;
  const transitionAtom = new Map(transition?.atoms.map(item => [item.kind === "exit" ? `exit:${item.id}` : item.id, item]));
  const transitionBond = new Map(transition?.bonds.map(item => [item.id, item]));
  const visibleAtomIds = new Set(renderDocument.atoms.map(atom => atom.id));
  const renderedAtoms = transition
    ? [...renderDocument.atoms, ...transition.atoms.filter(item => item.kind === "exit" && visibleAtomIds.has(item.id)).map(item => ({ id: `exit:${item.id}`, element: item.element, x: item.from.x, y: item.from.y, formalCharge: item.fromFormalCharge, lonePairs: item.fromLonePairs }))]
    : renderDocument.atoms;
  const transitionPoint = (atom: MoleculeDocument["atoms"][number]) => {
    const item = transitionAtom.get(atom.id); if (!item) return position(atom);
    const t = transitionProgress; return { x: item.from.x + (item.to.x-item.from.x)*t, y: item.from.y + (item.to.y-item.from.y)*t };
  };
  const wheel=(event:WheelEvent<SVGSVGElement>)=>{const action=canvasWheelAction(event);if(action==="none"||readonly)return;event.preventDefault();if(action==="pan-horizontal"){onPanChange({x:pan.x-event.deltaY,y:pan.y});return;}const next=zoomViewportFromWheel({zoom,panX:pan.x,panY:pan.y},event.deltaY,{x:event.clientX,y:event.clientY},event.currentTarget.getBoundingClientRect(),{width:800,height:520});onZoomChange(next.zoom);onPanChange({x:next.panX,y:next.panY});};

  return <svg ref={svgRef} className="molecule-canvas" data-display-mode={displayMode} data-snap-animating={snapAnimating} data-transition-progress={transitionProgress} data-transition-active={Boolean(transition)} viewBox="0 0 800 520" role="application" aria-label="Molecule construction canvas"
    onWheel={readonly?undefined:wheel} onPointerDown={handleBackgroundDown} onPointerMove={handleMove} onPointerUp={event => finishDrag(event)} onPointerCancel={event => finishDrag(event, true)}>
    <SandboxCanvasBackground width={800} height={520}/>
    <g className={transitionFrom ? "molecule-document-transition" : undefined} transform={`translate(${400 + pan.x} ${260 + pan.y}) scale(${zoom})`}>
      {(transition ? [...renderedBondDocument.bonds,...transition.bonds.filter(item=>item.kind==="exit" && !hiddenHydrogenIds.has(item.from.source) && !hiddenHydrogenIds.has(item.from.target)).map(item=>({id:`exit:${item.id}`,source:item.from.source,target:item.from.target,order:item.fromOrder as BondOrder}))] : renderedBondDocument.bonds).map(bond => {
        const isExit = String(bond.id).startsWith("exit:");
        const entering=transitionBond.get(isExit ? String(bond.id).slice(5) : bond.id); const oldSource=transitionFrom?.atoms.find(atom=>atom.id===entering?.from.source); const oldTarget=transitionFrom?.atoms.find(atom=>atom.id===entering?.from.target);
        const sourceAtom = isExit ? oldSource : document.atoms.find(atom => atom.id === bond.source) ?? oldSource, targetAtom = isExit ? oldTarget : document.atoms.find(atom => atom.id === bond.target) ?? oldTarget;
        if (!sourceAtom || !targetAtom) return null;
        const source = transition && entering && !isExit ? {x:(oldSource?.x??sourceAtom.x)+((document.atoms.find(atom=>atom.id===entering.to.source)?.x??sourceAtom.x)-(oldSource?.x??sourceAtom.x))*transitionProgress,y:(oldSource?.y??sourceAtom.y)+((document.atoms.find(atom=>atom.id===entering.to.source)?.y??sourceAtom.y)-(oldSource?.y??sourceAtom.y))*transitionProgress} : position(sourceAtom), target = transition && entering && !isExit ? {x:(oldTarget?.x??targetAtom.x)+((document.atoms.find(atom=>atom.id===entering.to.target)?.x??targetAtom.x)-(oldTarget?.x??targetAtom.x))*transitionProgress,y:(oldTarget?.y??targetAtom.y)+((document.atoms.find(atom=>atom.id===entering.to.target)?.y??targetAtom.y)-(oldTarget?.y??targetAtom.y))*transitionProgress} : position(targetAtom);
        const dx = target.x - source.x, dy = target.y - source.y, length = Math.hypot(dx, dy) || 1, nx = -dy / length, ny = dx / length;
        const ux = dx / length, uy = dy / length, sourceRadius = atomVisual(sourceAtom.element, displayMode).radius, targetRadius = atomVisual(targetAtom.element, displayMode).radius;
        const x1 = source.x + ux * sourceRadius, y1 = source.y + uy * sourceRadius, x2 = target.x - ux * targetRadius, y2 = target.y - uy * targetRadius;
        const fromOrder=entering?.fromOrder??bond.order,toOrder=entering?.toOrder??bond.order,alpha=isExit?1-transitionProgress:entering?(fromOrder===0?transitionProgress:toOrder===0?1-transitionProgress:1):1,order=(transition&&entering&&fromOrder&&toOrder&&fromOrder!==toOrder?(transitionProgress<.5?fromOrder:toOrder):toOrder||fromOrder) as BondOrder;
        return <g key={bond.id} className="molecule-bond" opacity={alpha} data-selected={selectedBondId === bond.id} onPointerDown={event => !isExit&&handleBondDown(event, bond.id)}><line className="molecule-bond-hit" x1={source.x} y1={source.y} x2={target.x} y2={target.y} />{bondOffsets(order).map(offset => <line key={offset} x1={x1 + nx * offset} y1={y1 + uy*0 + ny * offset} x2={x2 + nx * offset} y2={y2 + ny * offset} />)}</g>;
      })}
      {bondPreview && (() => { const source = document.atoms.find(atom => atom.id === bondPreview.sourceId); return source ? <line className="molecule-bond-preview" x1={source.x} y1={source.y} x2={bondPreview.x} y2={bondPreview.y} /> : null; })()}
      {renderedAtoms.map(atom => {
        const item = transitionAtom.get(atom.id); const display = item ? transitionPoint(atom) : position(atom);
        const visual = atomVisual(atom.element, displayMode);
        const bondAvailability = atomBondAvailability(document, atom);
        const handleCount = !assistance.enforceValenceCapacity || bondAvailability.available === null ? 4 : Math.min(6, bondAvailability.available);
        const annotationAtom = item && transitionProgress < .5
          ? { ...atom, formalCharge: item.fromFormalCharge, lonePairs: item.fromLonePairs }
          : atom;
        const charge = annotationAtom.formalCharge === 0 ? "" : annotationAtom.formalCharge === 1 ? "+" : annotationAtom.formalCharge === -1 ? "−" : `${Math.abs(annotationAtom.formalCharge)}${annotationAtom.formalCharge > 0 ? "+" : "−"}`;
        const annotationDocument = atom.id.startsWith("exit:") && transitionFrom ? transitionFrom : document;
        const pairPositions = lonePairPositions(annotationDocument, annotationAtom, visual.radius);
        const alpha = item ? item.from.opacity + (item.to.opacity-item.from.opacity)*transitionProgress : atom.id.startsWith("exit:") ? 1-transitionProgress : 1;
        const validation = showValidationOverlay ? atomElectronStatus(document, atom) : null;
        return <g key={atom.id} className="molecule-atom" data-selected={selectedAtomId === atom.id || bondStart === atom.id} transform={`translate(${display.x} ${display.y})`} opacity={alpha} data-validation={validation?.status ?? "off"}
          style={{ "--atom-color": visual.color, "--atom-label-color": visual.labelColor } as CSSProperties}
          onPointerDown={event => handleAtomDown(event, atom.id)}>
          <circle r={Math.max(27, visual.radius)} className="molecule-atom-hit" />
          <circle r={visual.radius} className="molecule-atom-body" />
          <ScientificParticleShading radius={visual.radius}/>
          <text className="molecule-atom-label" textAnchor="middle" dominantBaseline="central">{atom.element}</text>
          {charge && <text className="molecule-atom-charge" x={visual.radius * .72} y={-visual.radius * .68}>{charge}</text>}
          {pairPositions.map(({ x, y, angle }, index) => <g key={index} className="molecule-lone-pair" transform={`translate(${x} ${y}) rotate(${angle * 180 / Math.PI + 90})`}><circle cx="-3" r="2" /><circle cx="3" r="2" /></g>)}
          {directBondOrder !== null && handleCount >= directBondOrder && (selectedAtomId === atom.id || bondStart === atom.id || (bondPreview && atom.id !== bondPreview.sourceId)) && !readonly && Array.from({ length: handleCount }, (_, index) => index * 360 / handleCount - 90).map(angle => { const radians = angle * Math.PI / 180, distance = visual.radius + 9; return <circle key={angle} className="molecule-connection-handle" data-target={bondPreview && atom.id !== bondPreview.sourceId} cx={Math.cos(radians) * distance} cy={Math.sin(radians) * distance} r={bondPreview && atom.id !== bondPreview.sourceId ? 4.5 : 3.5} onPointerDown={event => beginHandleBond(event, atom.id)} />; })}
          {validation?.status && validation.status !== "consistent" && <g className="molecule-validation-overlay-ring" data-status={validation.status}><circle r={visual.radius + 5} className="molecule-validation-ring" /><text className="molecule-validation-exclamation" textAnchor="middle" dominantBaseline="central">{validation.status === "inconsistent" ? "!" : "?"}</text></g>}
        </g>;
      })}
      {tool === "atom" && placementPreview && <g className="molecule-placement-preview" transform={`translate(${placementPreview.x} ${placementPreview.y})`} aria-hidden="true">
        <circle r={atomVisual(element, displayMode).radius}/><ScientificParticleShading radius={atomVisual(element, displayMode).radius}/><text textAnchor="middle" dominantBaseline="central">{element}</text>
      </g>}
    </g>
    {!document.atoms.length && <text x="400" y="260" className="molecule-empty-label" textAnchor="middle">Choose an element, then click to place one atom</text>}
  </svg>;
}
