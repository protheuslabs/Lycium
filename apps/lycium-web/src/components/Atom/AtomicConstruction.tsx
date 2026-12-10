"use client";

import { useMemo, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent, type WheelEvent } from "react";
import { Hand, Minus, MousePointer2, Plus } from "lucide-react";
import ElementPickerDialog from "../PeriodicTable/ElementPickerDialog";
import { getElement } from "../../chemistry-core";
import type { AtomAssistance } from "./atomConfig";
import { adjustManualElectronCount, atomicProperties, createAtomicDocument, elementIsotopes, groundStateOrbitals, orbitalElectronCount, shellTotals, type AtomicDocument } from "./atomicModel";
import { canvasWheelAction, clientDeltaToCanvas, zoomViewportFromWheel, type SandboxViewport } from "../Sandbox/sandboxViewport";
import SandboxCanvasBackground from "../Sandbox/SandboxCanvasBackground";
import PeriodicElementTile from "../PeriodicTable/PeriodicElementTile";
import AtomicDiagram, { nucleusLayout, nucleusParticles } from "./AtomicDiagram";

export type AtomicParticle = "proton" | "neutron" | "electron";
type Props = { document: AtomicDocument; assistance: AtomAssistance; readonly?: boolean; viewport: SandboxViewport; onViewportChange: (viewport: SandboxViewport) => void; onChange: (document: AtomicDocument) => void; transitionFrom?: AtomicDocument | null };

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

export default function AtomicConstruction({ document, assistance, readonly = false, viewport, onViewportChange, onChange, transitionFrom }: Props) {
  const [tool, setTool] = useState<AtomicParticle | "remove" | "select" | "pan">("proton");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedParticle, setSelectedParticle] = useState<string | null>(null);
  const [canvasHovered,setCanvasHovered] = useState(false);
  const panRef = useRef<{x:number;y:number;panX:number;panY:number}|null>(null);
  const properties = useMemo(() => atomicProperties(document), [document]);
  const isotopeOptions = useMemo(() => elementIsotopes(document.protons), [document.protons]);
  const nucleons = nucleusParticles(document.protons,document.neutrons);
  const previewNucleus = nucleusLayout(nucleons.length+1).positions.at(-1);
  const previewDocument = tool === "electron" ? withParticleCount(document,"electron",1,assistance) : null;
  const previewShells = previewDocument ? shellTotals(previewDocument.orbitals) : [];
  const previewElectron = previewShells.flatMap((count,shellIndex) => Array.from({length:count},(_,electronIndex) => {const angle=electronIndex*Math.PI*2/count-Math.PI/2,radius=92+shellIndex*54;return {shellIndex,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius}})).at(-1);
  const change = (particle: AtomicParticle, delta: number) => !readonly && onChange(withParticleCount(document, particle, delta, assistance));
  const drop = (event: DragEvent<SVGSVGElement>) => { event.preventDefault(); const particle = event.dataTransfer.getData("application/x-atomic-particle") as AtomicParticle; if (["proton","neutron","electron"].includes(particle)) change(particle, 1); };
  const electronCount = orbitalElectronCount(document.orbitals);
  const particleClick = (particle: AtomicParticle, id: string) => { if (tool === "remove") change(particle,-1); else if (tool === "select") setSelectedParticle(id); };
  const pointerDown = (event: PointerEvent<SVGSVGElement>) => { if (tool !== "pan") return; panRef.current={x:event.clientX,y:event.clientY,panX:viewport.panX,panY:viewport.panY};event.currentTarget.setPointerCapture(event.pointerId); };
  const pointerMove = (event: PointerEvent<SVGSVGElement>) => { if (!panRef.current) return; const delta=clientDeltaToCanvas({x:event.clientX-panRef.current.x,y:event.clientY-panRef.current.y},event.currentTarget.getBoundingClientRect(),{width:760,height:520});onViewportChange({...viewport,panX:panRef.current.panX+delta.x,panY:panRef.current.panY+delta.y}); };
  const wheel = (event: WheelEvent<SVGSVGElement>) => { const action=canvasWheelAction(event);if(action==="none"||readonly)return;event.preventDefault();if(action==="pan-horizontal"){onViewportChange({...viewport,panX:viewport.panX-event.deltaY});return;}onViewportChange(zoomViewportFromWheel(viewport,event.deltaY,{x:event.clientX,y:event.clientY},event.currentTarget.getBoundingClientRect(),{width:760,height:520})); };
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
        <g transform={`translate(${380+viewport.panX} ${260+viewport.panY}) scale(${viewport.zoom})`}>
          <AtomicDiagram document={document} transitionFrom={transitionFrom} showCounts={assistance.displayParticleCounts} selectedParticle={selectedParticle} onParticleClick={particleClick}/>
          {canvasHovered && (tool === "proton" || tool === "neutron") && previewNucleus && <circle className={`atom-placement-ghost atom-${tool}`} cx={previewNucleus.x} cy={previewNucleus.y} r={nucleusLayout(nucleons.length+1).particleRadius}/>}
          {canvasHovered && tool === "electron" && previewElectron && <circle className="atom-placement-ghost atom-electron" cx={previewElectron.x} cy={previewElectron.y} r="7"/>}
        </g>
      </svg>
      <p>Educational shell diagram. Electron positions indicate occupancy, not literal circular trajectories.</p>
    </div>
    <aside className="atom-inspector">
      <div className="atom-identity">{assistance.identifyElement&&properties.element?<PeriodicElementTile element={properties.element} footer="weight" className="atom-element-tile" tileStyle={{"--tile-size":"3.8rem"} as CSSProperties}/>:<span className="atom-element-placeholder">?</span>}<div><strong>{assistance.identifyElement ? properties.element?.name ?? "Unknown element" : "Element hidden"}</strong>{assistance.identifyElement && properties.element && <small>{properties.element.familyLabel}{properties.element.group ? ` · Group ${properties.element.group}` : ""} · Period {properties.element.period}</small>}</div></div>
      <div className="atom-count-controls">{(["proton","neutron","electron"] as const).map(particle => { const value = document[particle === "proton" ? "protons" : particle === "neutron" ? "neutrons" : "electrons"]; return <div key={particle}><span>{particle}s</span><button aria-label={`Remove ${particle}`} disabled={readonly || value === 0} onClick={() => change(particle,-1)}><Minus size={14}/></button><b>{assistance.displayParticleCounts ? value : "?"}</b><button aria-label={`Add ${particle}`} disabled={readonly} onClick={() => change(particle,1)}><Plus size={14}/></button></div>; })}</div>
      {!readonly && assistance.displayMassNumber && assistance.displayIsotopeNotation && properties.element && <label className="atom-isotope-picker">
        <span>Nuclide</span>
        <select
          aria-label="Select isotope"
          value={isotopeOptions.some(item => item.massNumber === properties.massNumber) ? String(properties.massNumber) : "custom"}
          onChange={event => {
            const mass = Number(event.target.value);
            if (Number.isInteger(mass) && mass >= document.protons) {
              onChange({ ...document, neutrons: mass - document.protons });
            }
          }}
        >
          {!isotopeOptions.some(item => item.massNumber === properties.massNumber) && (
            <option value="custom">{properties.element.symbol}-{properties.massNumber} ({document.neutrons} n)</option>
          )}
          {isotopeOptions.map(item => (
            <option key={item.massNumber} value={String(item.massNumber)}>
              {item.label} ({item.neutrons} n)
            </option>
          ))}
        </select>
      </label>}
      <dl className="atom-derived-properties">{assistance.displayMassNumber && <div><dt>Mass number</dt><dd><strong>{properties.massNumber}</strong><small>{document.protons} + {document.neutrons}</small></dd></div>}{assistance.displayCharge && <><div><dt>Net charge</dt><dd><strong>{properties.charge}</strong><small>{document.protons} − {document.electrons}</small></dd></div><div><dt>Electrical state</dt><dd><strong>{properties.charge === 0 ? "Neutral atom" : properties.charge > 0 ? "Cation" : "Anion"}</strong>{!readonly && properties.element && properties.charge !== 0 && <button type="button" className="atom-neutralize" onClick={() => { const delta=document.protons-document.electrons; onChange(withParticleCount(document,"electron",delta,assistance)); }}>Make neutral</button>}</dd></div><div><dt>Ion notation</dt><dd>{properties.element ? <span className="atomic-notation">{properties.element.symbol}{properties.charge !== 0 && <sup>{Math.abs(properties.charge) === 1 ? "" : Math.abs(properties.charge)}{properties.charge > 0 ? "+" : "−"}</sup>}</span> : "—"}</dd></div></>}{assistance.displayIsotopeNotation && <div><dt>Isotope notation</dt><dd>{properties.element ? <span className="atomic-isotope"><sup>{properties.massNumber}</sup><sub>{properties.atomicNumber}</sub><span>{properties.element.symbol}</span></span> : "—"}</dd></div>}{assistance.displayElectronConfiguration && <div><dt>Orbital electrons</dt><dd><strong>{electronCount}</strong></dd></div>}</dl>
      {assistance.allowPeriodicTable && <button type="button" className="atom-periodic-button" onClick={() => setPickerOpen(true)}>Choose element</button>}
    </aside>
    <ElementPickerDialog open={pickerOpen} selectedSymbols={properties.element ? [properties.element.symbol] : []} onChange={symbols => { const element = symbols[0]; if (!element) return; const selected = getElement(element); if (!selected) return; const nextElectrons = document.orbitalSource === "generated" && assistance.fillGroundState ? selected.atomicNumber : document.electrons; onChange({ ...document, protons:selected.atomicNumber,electrons:nextElectrons,orbitals:document.orbitalSource === "generated" && assistance.fillGroundState ? createAtomicDocument(selected.atomicNumber,document.neutrons,nextElectrons).orbitals : document.orbitals }); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />
    </div>;
}
