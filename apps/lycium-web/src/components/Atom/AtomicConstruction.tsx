"use client";

import { useMemo, useRef, useState, type DragEvent, type PointerEvent, type WheelEvent } from "react";
import { Hand, Minus, MousePointer2, Plus } from "lucide-react";
import ElementPickerDialog from "../PeriodicTable/ElementPickerDialog";
import { getElement } from "../../chemistry-core";
import type { AtomAssistance } from "./atomConfig";
import { atomicProperties, createAtomicDocument, groundStateOrbitals, orbitalElectronCount, shellTotals, type AtomicDocument } from "./atomicModel";
import { zoomAtPoint, type SandboxViewport } from "../Sandbox/sandboxViewport";

export type AtomicParticle = "proton" | "neutron" | "electron";
type Props = { document: AtomicDocument; assistance: AtomAssistance; readonly?: boolean; viewport: SandboxViewport; onViewportChange: (viewport: SandboxViewport) => void; onChange: (document: AtomicDocument) => void };

function withParticleCount(document: AtomicDocument, particle: AtomicParticle, delta: number, assistance: AtomAssistance) {
  const key = particle === "proton" ? "protons" : particle === "neutron" ? "neutrons" : "electrons";
  const next = { ...document, [key]: Math.max(0, document[key] + delta) };
  if (particle === "electron" || particle === "proton") {
    if (document.orbitalSource === "generated" && assistance.fillGroundState) next.orbitals = groundStateOrbitals(next.protons, next.electrons).orbitals;
  }
  return next;
}

function nucleusPositions(count: number) {
  return Array.from({ length: Math.min(48, count) }, (_, index) => {
    const ring = Math.ceil(Math.sqrt(index + 1)), angle = index * 2.399963, radius = ring * 7;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

export default function AtomicConstruction({ document, assistance, readonly = false, viewport, onViewportChange, onChange }: Props) {
  const [tool, setTool] = useState<AtomicParticle | "remove" | "select" | "pan">("proton");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedParticle, setSelectedParticle] = useState<string | null>(null);
  const panRef = useRef<{x:number;y:number;panX:number;panY:number}|null>(null);
  const properties = useMemo(() => atomicProperties(document), [document]);
  const shells = document.orbitalSource === "manual" ? shellTotals(document.orbitals) : groundStateOrbitals(document.protons, document.electrons).orbitals.length ? shellTotals(groundStateOrbitals(document.protons, document.electrons).orbitals) : [];
  const protons = nucleusPositions(document.protons), neutrons = nucleusPositions(document.neutrons).map((point, index) => ({ ...point, x: point.x + (index % 2 ? 4 : -4), y: point.y + (index % 3 ? -3 : 3) }));
  const change = (particle: AtomicParticle, delta: number) => !readonly && onChange(withParticleCount(document, particle, delta, assistance));
  const drop = (event: DragEvent<SVGSVGElement>) => { event.preventDefault(); const particle = event.dataTransfer.getData("application/x-atomic-particle") as AtomicParticle; if (["proton","neutron","electron"].includes(particle)) change(particle, 1); };
  const electronCount = orbitalElectronCount(document.orbitals);
  const particleClick = (event: React.MouseEvent, particle: AtomicParticle, id: string) => { if (tool === "remove") { event.stopPropagation(); change(particle,-1); } else if (tool === "select") { event.stopPropagation(); setSelectedParticle(id); } };
  const pointerDown = (event: PointerEvent<SVGSVGElement>) => { if (tool !== "pan") return; panRef.current={x:event.clientX,y:event.clientY,panX:viewport.panX,panY:viewport.panY};event.currentTarget.setPointerCapture(event.pointerId); };
  const pointerMove = (event: PointerEvent<SVGSVGElement>) => { if (!panRef.current) return; const bounds=event.currentTarget.getBoundingClientRect();onViewportChange({...viewport,panX:panRef.current.panX+(event.clientX-panRef.current.x)*760/bounds.width,panY:panRef.current.panY+(event.clientY-panRef.current.y)*520/bounds.height}); };
  const wheel = (event: WheelEvent<SVGSVGElement>) => { event.preventDefault(); const bounds=event.currentTarget.getBoundingClientRect(),anchor={x:(event.clientX-bounds.left)*760/bounds.width,y:(event.clientY-bounds.top)*520/bounds.height};onViewportChange(zoomAtPoint(viewport,viewport.zoom*(event.deltaY>0?.9:1.1),anchor,{width:760,height:520})); };
  return <div className="atom-construction-layout">
    <nav className="atom-particle-tools" aria-label="Atomic construction tools">
      <button type="button" data-active={tool === "select"} onClick={() => setTool("select")}><MousePointer2 size={15}/>Select</button>
      <button type="button" data-active={tool === "pan"} onClick={() => setTool("pan")}><Hand size={15}/>Pan</button>
      {(["proton","neutron","electron"] as const).map(particle => <button key={particle} type="button" disabled={readonly} draggable={!readonly} data-active={tool === particle} onDragStart={event => event.dataTransfer.setData("application/x-atomic-particle", particle)} onClick={() => setTool(particle)}><span data-particle={particle[0]} />{particle}</button>)}
      <button type="button" disabled={readonly} data-active={tool === "remove"} onClick={() => setTool("remove")}>− Remove</button>
    </nav>
    <div className="atom-canvas-wrap">
      <svg className="atom-canvas" viewBox="0 0 760 520" role="application" aria-label="Atomic construction canvas" onDragOver={event => event.preventDefault()} onDrop={drop} onWheel={wheel} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => {panRef.current=null}} onPointerCancel={() => {panRef.current=null}} onClick={() => (tool === "proton" || tool === "neutron" || tool === "electron") && change(tool, 1)}>
        <g transform={`translate(${380+viewport.panX} ${260+viewport.panY}) scale(${viewport.zoom})`}>
          {shells.map((_, index) => <circle key={index} className="atom-shell" r={92 + index * 54} />)}
          {shells.flatMap((count, shellIndex) => Array.from({ length: count }, (_, electronIndex) => { const id=`e-${shellIndex}-${electronIndex}`,angle = electronIndex * Math.PI * 2 / count - Math.PI / 2, radius = 92 + shellIndex * 54; return <circle key={id} data-selected={selectedParticle===id} className="atom-particle atom-electron" cx={Math.cos(angle) * radius} cy={Math.sin(angle) * radius} r="7" onClick={event => particleClick(event,"electron",id)} />; }))}
          <circle className="atom-nucleus-field" r={Math.min(76, 35 + Math.sqrt(document.protons + document.neutrons) * 5)} />
          {protons.map((point,index) => {const id=`p-${index}`;return <g key={id} data-selected={selectedParticle===id} transform={`translate(${point.x} ${point.y})`} onClick={event => particleClick(event,"proton",id)}><circle className="atom-particle atom-proton" r="10"/><text>+</text></g>})}
          {neutrons.map((point,index) => {const id=`n-${index}`;return <g key={id} data-selected={selectedParticle===id} transform={`translate(${point.x} ${point.y})`} onClick={event => particleClick(event,"neutron",id)}><circle className="atom-particle atom-neutron" r="10"/><text>n</text></g>})}
          {document.protons + document.neutrons > 48 && <text className="atom-overflow-count" y="6">+{document.protons + document.neutrons - 48}</text>}
        </g>
      </svg>
      <p>Educational shell diagram. Electron positions indicate occupancy, not literal circular trajectories.</p>
    </div>
    <aside className="atom-inspector">
      <div className="atom-identity"><span>{assistance.identifyElement ? properties.element?.symbol ?? "?" : "?"}</span><div><strong>{assistance.identifyElement ? properties.element?.name ?? "Unknown element" : "Element hidden"}</strong>{assistance.identifyElement && properties.element && <small>Published atomic weight: {properties.element.atomicWeight.display}</small>}</div></div>
      <div className="atom-count-controls">{(["proton","neutron","electron"] as const).map(particle => { const value = document[particle === "proton" ? "protons" : particle === "neutron" ? "neutrons" : "electrons"]; return <div key={particle}><span>{particle}s</span><button aria-label={`Remove ${particle}`} disabled={readonly || value === 0} onClick={() => change(particle,-1)}><Minus size={14}/></button><b>{assistance.displayParticleCounts ? value : "?"}</b><button aria-label={`Add ${particle}`} disabled={readonly} onClick={() => change(particle,1)}><Plus size={14}/></button></div>; })}</div>
      <dl>{assistance.displayAtomicNumber && <div><dt>Atomic number</dt><dd>{properties.atomicNumber}</dd></div>}{assistance.displayMassNumber && <><div><dt>Mass number</dt><dd>{properties.massNumber}</dd></div><div><dt>Isotope stability</dt><dd>Verified stability data unavailable</dd></div></>}{assistance.displayCharge && <><div><dt>Net charge</dt><dd>{properties.charge}</dd></div><div><dt>Ion notation</dt><dd>{properties.ionNotation}</dd></div></>}{assistance.displayIsotopeNotation && <div><dt>Isotope</dt><dd>{properties.isotopeNotation}</dd></div>}{assistance.displayElectronConfiguration && <div><dt>Orbital electrons</dt><dd>{electronCount}</dd></div>}</dl>
      {assistance.allowPeriodicTable && <button type="button" className="atom-periodic-button" onClick={() => setPickerOpen(true)}>Choose element</button>}
    </aside>
    <ElementPickerDialog open={pickerOpen} selectedSymbols={properties.element ? [properties.element.symbol] : []} onChange={symbols => { const element = symbols[0]; if (!element) return; const selected = getElement(element); if (!selected) return; const nextElectrons = document.orbitalSource === "generated" && assistance.fillGroundState ? selected.atomicNumber : document.electrons; onChange({ ...document, protons:selected.atomicNumber,electrons:nextElectrons,orbitals:document.orbitalSource === "generated" && assistance.fillGroundState ? createAtomicDocument(selected.atomicNumber,document.neutrons,nextElectrons).orbitals : document.orbitals }); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />
    </div>;
}
