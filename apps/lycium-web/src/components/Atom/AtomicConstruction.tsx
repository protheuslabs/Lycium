"use client";

import { useMemo, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent, type WheelEvent } from "react";
import { Hand, Minus, MousePointer2, Plus } from "lucide-react";
import ElementPickerDialog from "../PeriodicTable/ElementPickerDialog";
import { getElement } from "../../chemistry-core";
import type { AtomAssistance } from "./atomConfig";
import { adjustManualElectronCount, atomicProperties, createAtomicDocument, groundStateOrbitals, orbitalElectronCount, shellTotals, type AtomicDocument } from "./atomicModel";
import { clientDeltaToCanvas, zoomViewportFromWheel, type SandboxViewport } from "../Sandbox/sandboxViewport";
import ScientificParticleShading from "../Sandbox/ScientificParticleShading";
import SandboxCanvasBackground from "../Sandbox/SandboxCanvasBackground";
import PeriodicElementTile from "../PeriodicTable/PeriodicElementTile";

export type AtomicParticle = "proton" | "neutron" | "electron";
type Props = { document: AtomicDocument; assistance: AtomAssistance; readonly?: boolean; viewport: SandboxViewport; onViewportChange: (viewport: SandboxViewport) => void; onChange: (document: AtomicDocument) => void };

function withParticleCount(document: AtomicDocument, particle: AtomicParticle, delta: number, assistance: AtomAssistance) {
  const key = particle === "proton" ? "protons" : particle === "neutron" ? "neutrons" : "electrons";
  const next = { ...document, [key]: Math.max(0, document[key] + delta) };
  if (particle === "electron" || particle === "proton") {
    if (document.orbitalSource === "generated" && assistance.fillGroundState) next.orbitals = groundStateOrbitals(next.protons, next.electrons).orbitals;
    else if (particle === "electron") {
      next.orbitals = adjustManualElectronCount(document.orbitals,next.electrons-document.electrons);
      next.electrons = orbitalElectronCount(next.orbitals);
      next.orbitalSource = "manual";
    }
  }
  return next;
}

function nucleusLayout(count: number) {
  const visibleCount = Math.min(48,count);
  const maxRing = visibleCount <= 1 ? 0 : Math.ceil((Math.sqrt(12 * (visibleCount - 1) + 9) - 3) / 6);
  const particleRadius = Math.max(5.8,Math.min(10,31 / Math.max(1,maxRing + .5)));
  const positions = Array.from({ length:visibleCount },(_,index) => {
    if (index === 0) return {x:0,y:0};
    const ring = Math.ceil((Math.sqrt(12 * index + 9) - 3) / 6);
    const firstInRing = 1 + 3 * (ring - 1) * ring;
    const positionInRing = index - firstInRing;
    const angle = positionInRing * Math.PI * 2 / (ring * 6) - Math.PI / 2 + ring * .19;
    const radius = ring * particleRadius * 2.12;
    return {x:Math.cos(angle)*radius,y:Math.sin(angle)*radius};
  });
  return {positions,particleRadius,boundaryRadius:Math.max(34,maxRing * particleRadius * 2.12 + particleRadius + 9)};
}

function nucleusParticles(protons: number, neutrons: number) {
  const particles: ("proton" | "neutron")[] = [];
  let protonCount = 0, neutronCount = 0;
  while (protonCount < protons || neutronCount < neutrons) {
    if (protonCount < protons) { particles.push("proton"); protonCount += 1; }
    if (neutronCount < neutrons) { particles.push("neutron"); neutronCount += 1; }
  }
  return particles;
}

export default function AtomicConstruction({ document, assistance, readonly = false, viewport, onViewportChange, onChange }: Props) {
  const [tool, setTool] = useState<AtomicParticle | "remove" | "select" | "pan">("proton");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedParticle, setSelectedParticle] = useState<string | null>(null);
  const [canvasHovered,setCanvasHovered] = useState(false);
  const panRef = useRef<{x:number;y:number;panX:number;panY:number}|null>(null);
  const properties = useMemo(() => atomicProperties(document), [document]);
  const shells = document.orbitalSource === "manual" ? shellTotals(document.orbitals) : groundStateOrbitals(document.protons, document.electrons).orbitals.length ? shellTotals(groundStateOrbitals(document.protons, document.electrons).orbitals) : [];
  const nucleons = nucleusParticles(document.protons,document.neutrons);
  const nucleus = nucleusLayout(nucleons.length);
  const visibleNucleons = nucleus.positions.map((point,index) => ({...point,kind:nucleons[index],sourceIndex:nucleons.slice(0,index).filter(kind => kind === nucleons[index]).length}));
  const atomRadius = shells.length ? 92 + (shells.length - 1) * 54 + (assistance.displayParticleCounts ? 48 : 0) : nucleus.boundaryRadius;
  const fitScale = Math.min(1,215 / Math.max(1,atomRadius));
  const shellElectrons = shells.flatMap((count,shellIndex) => Array.from({length:count},(_,electronIndex) => {
    const angle=electronIndex*Math.PI*2/count-Math.PI/2,radius=92+shellIndex*54;
    return {id:`e-${shellIndex}-${electronIndex}`,shellIndex,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius};
  }));
  const previewNucleus = nucleusLayout(nucleons.length+1).positions.at(-1);
  const previewDocument = tool === "electron" ? withParticleCount(document,"electron",1,assistance) : null;
  const previewShells = previewDocument ? shellTotals(previewDocument.orbitals) : [];
  const previewElectron = previewShells.flatMap((count,shellIndex) => Array.from({length:count},(_,electronIndex) => {const angle=electronIndex*Math.PI*2/count-Math.PI/2,radius=92+shellIndex*54;return {shellIndex,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius}})).at(-1);
  const change = (particle: AtomicParticle, delta: number) => !readonly && onChange(withParticleCount(document, particle, delta, assistance));
  const drop = (event: DragEvent<SVGSVGElement>) => { event.preventDefault(); const particle = event.dataTransfer.getData("application/x-atomic-particle") as AtomicParticle; if (["proton","neutron","electron"].includes(particle)) change(particle, 1); };
  const electronCount = orbitalElectronCount(document.orbitals);
  const particleClick = (event: React.MouseEvent, particle: AtomicParticle, id: string) => { if (tool === "remove") { event.stopPropagation(); change(particle,-1); } else if (tool === "select") { event.stopPropagation(); setSelectedParticle(id); } };
  const pointerDown = (event: PointerEvent<SVGSVGElement>) => { if (tool !== "pan") return; panRef.current={x:event.clientX,y:event.clientY,panX:viewport.panX,panY:viewport.panY};event.currentTarget.setPointerCapture(event.pointerId); };
  const pointerMove = (event: PointerEvent<SVGSVGElement>) => { if (!panRef.current) return; const delta=clientDeltaToCanvas({x:event.clientX-panRef.current.x,y:event.clientY-panRef.current.y},event.currentTarget.getBoundingClientRect(),{width:760,height:520});onViewportChange({...viewport,panX:panRef.current.panX+delta.x,panY:panRef.current.panY+delta.y}); };
  const wheel = (event: WheelEvent<SVGSVGElement>) => { event.preventDefault();onViewportChange(zoomViewportFromWheel(viewport,event.deltaY,{x:event.clientX,y:event.clientY},event.currentTarget.getBoundingClientRect(),{width:760,height:520})); };
  return <div className="atom-construction-layout">
    <nav className="atom-particle-tools" aria-label="Atomic construction tools">
      <button type="button" data-active={tool === "select"} onClick={() => setTool("select")}><MousePointer2 size={15}/>Select</button>
      <button type="button" data-active={tool === "pan"} onClick={() => setTool("pan")}><Hand size={15}/>Pan</button>
      {(["proton","neutron","electron"] as const).map(particle => <button key={particle} type="button" disabled={readonly} draggable={!readonly} data-active={tool === particle} onDragStart={event => event.dataTransfer.setData("application/x-atomic-particle", particle)} onClick={() => setTool(particle)}><span data-particle={particle[0]} />{particle}</button>)}
      <button type="button" disabled={readonly} data-active={tool === "remove"} onClick={() => setTool("remove")}>− Remove</button>
    </nav>
    <div className="atom-canvas-wrap">
      <svg className="atom-canvas" viewBox="0 0 760 520" role="application" aria-label="Atomic construction canvas" onPointerEnter={() => setCanvasHovered(true)} onPointerLeave={() => setCanvasHovered(false)} onDragOver={event => event.preventDefault()} onDrop={drop} onWheel={wheel} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => {panRef.current=null}} onPointerCancel={() => {panRef.current=null}} onClick={() => (tool === "proton" || tool === "neutron" || tool === "electron") && change(tool, 1)}>
        <SandboxCanvasBackground width={760} height={520}/>
        <g transform={`translate(${380+viewport.panX} ${260+viewport.panY}) scale(${viewport.zoom})`}><g transform={`scale(${fitScale})`}>
          {shells.map((count,index) => {const radius=92+index*54;return <g key={index} className="atom-shell-group"><circle className="atom-shell" r={radius}/>{assistance.displayParticleCounts && <><text className="atom-shell-label" x={radius+9} y="-8">Shell {index+1}</text><text className="atom-shell-occupancy" x={radius+9} y="9">{count} e⁻</text></>}</g>})}
          {shellElectrons.map(electron => <g key={electron.id} className="atom-particle-entry atom-position" style={{"--atom-x":`${electron.x}px`,"--atom-y":`${electron.y}px`} as CSSProperties}><circle data-selected={selectedParticle===electron.id} className="atom-particle atom-electron" r="7" onClick={event => particleClick(event,"electron",electron.id)} /><ScientificParticleShading radius={7}/></g>)}
          <circle className="atom-nucleus-field" r={nucleus.boundaryRadius}/>
          {visibleNucleons.map(point => {const id=`${point.kind[0]}-${point.sourceIndex}`;return <g key={id} className="atom-particle-entry atom-position" data-selected={selectedParticle===id} style={{"--atom-x":`${point.x}px`,"--atom-y":`${point.y}px`} as CSSProperties} onClick={event => particleClick(event,point.kind,id)}><circle className={`atom-particle atom-${point.kind}`} r={nucleus.particleRadius}/><ScientificParticleShading radius={nucleus.particleRadius}/><text>{point.kind === "proton" ? "+" : "n"}</text></g>})}
          {document.protons + document.neutrons > visibleNucleons.length && <text className="atom-overflow-count" y="6">+{document.protons + document.neutrons - visibleNucleons.length}</text>}
          {canvasHovered && (tool === "proton" || tool === "neutron") && previewNucleus && <circle className={`atom-placement-ghost atom-${tool}`} cx={previewNucleus.x} cy={previewNucleus.y} r={nucleusLayout(nucleons.length+1).particleRadius}/>}
          {canvasHovered && tool === "electron" && previewElectron && <circle className="atom-placement-ghost atom-electron" cx={previewElectron.x} cy={previewElectron.y} r="7"/>}
        </g></g>
      </svg>
      <p>Educational shell diagram. Electron positions indicate occupancy, not literal circular trajectories.</p>
    </div>
    <aside className="atom-inspector">
      <div className="atom-identity">{assistance.identifyElement&&properties.element?<PeriodicElementTile element={properties.element} footer="weight" className="atom-element-tile" tileStyle={{"--tile-size":"3.8rem"} as CSSProperties}/>:<span className="atom-element-placeholder">?</span>}<div><strong>{assistance.identifyElement ? properties.element?.name ?? "Unknown element" : "Element hidden"}</strong>{assistance.identifyElement && properties.element && <small>{properties.element.familyLabel}{properties.element.group ? ` · Group ${properties.element.group}` : ""} · Period {properties.element.period}</small>}</div></div>
      <div className="atom-count-controls">{(["proton","neutron","electron"] as const).map(particle => { const value = document[particle === "proton" ? "protons" : particle === "neutron" ? "neutrons" : "electrons"]; return <div key={particle}><span>{particle}s</span><button aria-label={`Remove ${particle}`} disabled={readonly || value === 0} onClick={() => change(particle,-1)}><Minus size={14}/></button><b>{assistance.displayParticleCounts ? value : "?"}</b><button aria-label={`Add ${particle}`} disabled={readonly} onClick={() => change(particle,1)}><Plus size={14}/></button></div>; })}</div>
      <dl className="atom-derived-properties">{assistance.displayMassNumber && <div><dt>Mass number</dt><dd><strong>{properties.massNumber}</strong><small>{document.protons} + {document.neutrons}</small></dd></div>}{assistance.displayCharge && <><div><dt>Net charge</dt><dd><strong>{properties.charge}</strong><small>{document.protons} − {document.electrons}</small></dd></div><div><dt>Electrical state</dt><dd><strong>{properties.charge === 0 ? "Neutral atom" : properties.charge > 0 ? "Cation" : "Anion"}</strong>{!readonly && properties.element && properties.charge !== 0 && <button type="button" className="atom-neutralize" onClick={() => { const delta=document.protons-document.electrons; onChange(withParticleCount(document,"electron",delta,assistance)); }}>Make neutral</button>}</dd></div><div><dt>Ion notation</dt><dd>{properties.element ? <span className="atomic-notation">{properties.element.symbol}{properties.charge !== 0 && <sup>{Math.abs(properties.charge) === 1 ? "" : Math.abs(properties.charge)}{properties.charge > 0 ? "+" : "−"}</sup>}</span> : "—"}</dd></div></>}{assistance.displayIsotopeNotation && <div><dt>Isotope notation</dt><dd>{properties.element ? <span className="atomic-isotope"><sup>{properties.massNumber}</sup><sub>{properties.atomicNumber}</sub><span>{properties.element.symbol}</span></span> : "—"}</dd></div>}{assistance.displayElectronConfiguration && <div><dt>Orbital electrons</dt><dd><strong>{electronCount}</strong></dd></div>}</dl>
      {assistance.allowPeriodicTable && <button type="button" className="atom-periodic-button" onClick={() => setPickerOpen(true)}>Choose element</button>}
    </aside>
    <ElementPickerDialog open={pickerOpen} selectedSymbols={properties.element ? [properties.element.symbol] : []} onChange={symbols => { const element = symbols[0]; if (!element) return; const selected = getElement(element); if (!selected) return; const nextElectrons = document.orbitalSource === "generated" && assistance.fillGroundState ? selected.atomicNumber : document.electrons; onChange({ ...document, protons:selected.atomicNumber,electrons:nextElectrons,orbitals:document.orbitalSource === "generated" && assistance.fillGroundState ? createAtomicDocument(selected.atomicNumber,document.neutrons,nextElectrons).orbitals : document.orbitals }); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />
    </div>;
}
