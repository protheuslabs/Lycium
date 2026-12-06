import ScientificParticleShading from "../Sandbox/ScientificParticleShading";
import { groundStateOrbitals, shellTotals, type AtomicDocument } from "./atomicModel";
import React, { type CSSProperties } from "react";

export function nucleusLayout(count: number) {
  const visibleCount = Math.min(48, count);
  const maxRing = visibleCount <= 1 ? 0 : Math.ceil((Math.sqrt(12 * (visibleCount - 1) + 9) - 3) / 6);
  const particleRadius = Math.max(5.8, Math.min(10, 31 / Math.max(1, maxRing + .5)));
  const positions = Array.from({ length: visibleCount }, (_, index) => {
    if (index === 0) return { x: 0, y: 0 };
    const ring = Math.ceil((Math.sqrt(12 * index + 9) - 3) / 6);
    const firstInRing = 1 + 3 * (ring - 1) * ring;
    const positionInRing = index - firstInRing;
    const angle = positionInRing * Math.PI * 2 / (ring * 6) - Math.PI / 2 + ring * .19;
    const radius = ring * particleRadius * 2.12;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
  return { positions, particleRadius, boundaryRadius: Math.max(34, maxRing * particleRadius * 2.12 + particleRadius + 9) };
}

export function nucleusParticles(protons: number, neutrons: number) {
  const particles: ("proton" | "neutron")[] = [];
  let protonCount = 0, neutronCount = 0;
  while (protonCount < protons || neutronCount < neutrons) {
    if (protonCount < protons) { particles.push("proton"); protonCount += 1; }
    if (neutronCount < neutrons) { particles.push("neutron"); neutronCount += 1; }
  }
  return particles;
}

/** Render-only view shared by Atom Studio and scientific document captures. */
export default function AtomicDiagram({ document, transitionFrom, showCounts = false, selectedParticle, onParticleClick }: { document: AtomicDocument; transitionFrom?: AtomicDocument | null; showCounts?: boolean; selectedParticle?: string | null; onParticleClick?: (particle: "proton" | "neutron" | "electron", id: string) => void }) {
  const shells = document.orbitalSource === "manual"
    ? shellTotals(document.orbitals)
    : shellTotals(groundStateOrbitals(document.protons, document.electrons).orbitals);
  const nucleons = nucleusParticles(document.protons, document.neutrons);
  const nucleus = nucleusLayout(nucleons.length);
  const visibleNucleons = nucleus.positions.map((point, index) => ({ ...point, kind: nucleons[index]! }));
  const atomRadius = shells.length ? 92 + (shells.length - 1) * 54 + (showCounts ? 48 : 0) : nucleus.boundaryRadius;
  const fitScale = Math.min(1, 215 / Math.max(1, atomRadius));
  const shellElectrons = shells.flatMap((count, shellIndex) => Array.from({ length: count }, (_, electronIndex) => {
    const angle = electronIndex * Math.PI * 2 / count - Math.PI / 2, radius = 92 + shellIndex * 54;
    return { id: `e-${shellIndex}-${electronIndex}`, shellIndex, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  }));
  const currentIds = new Set([...nucleons.map((kind, index) => `${kind[0]}-${nucleons.slice(0,index).filter(item=>item===kind).length}`), ...shellElectrons.map(item=>item.id)]);
  const oldNucleons = transitionFrom ? nucleusParticles(transitionFrom.protons,transitionFrom.neutrons) : [];
  const oldNucleus = transitionFrom ? nucleusLayout(oldNucleons.length) : null;
  const oldParticles = transitionFrom ? [
    ...oldNucleons.map((kind,index)=>({id:`${kind[0]}-${oldNucleons.slice(0,index).filter(item=>item===kind).length}`,kind,...oldNucleus!.positions[index]!})),
    ...shellTotals(transitionFrom.orbitalSource === "manual" ? transitionFrom.orbitals : groundStateOrbitals(transitionFrom.protons,transitionFrom.electrons).orbitals).flatMap((count,shellIndex)=>Array.from({length:count},(_,electronIndex)=>{const angle=electronIndex*Math.PI*2/count-Math.PI/2,radius=92+shellIndex*54;return{id:`e-${shellIndex}-${electronIndex}`,kind:"electron" as const,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius}})),
  ].filter(item=>!currentIds.has(item.id)) : [];
  return <g transform={`scale(${fitScale})`}>
    {shells.map((count, index) => { const radius = 92 + index * 54; return <g key={index} className="atom-shell-group"><circle className="atom-shell" r={radius}/>{showCounts && <><text className="atom-shell-label" x={radius + 9} y="-8">Shell {index + 1}</text><text className="atom-shell-occupancy" x={radius + 9} y="9">{count} e⁻</text></>}</g>; })}
    {shellElectrons.map(electron => <g key={electron.id} className="atom-particle-entry atom-position" style={{ "--atom-x": `${electron.x}px`, "--atom-y": `${electron.y}px` } as CSSProperties}><circle data-selected={selectedParticle === electron.id} className="atom-particle atom-electron" r="7" onClick={event => { event.stopPropagation(); onParticleClick?.("electron", electron.id); }}/><ScientificParticleShading radius={7}/></g>)}
    {oldParticles.map(particle=><g key={`exit-${particle.id}`} className="atom-particle-exit" style={{ "--atom-x": `${particle.x}px`, "--atom-y": `${particle.y}px` } as CSSProperties}><circle className={`atom-particle atom-${particle.kind}`} r={particle.kind==="electron"?7:nucleus.particleRadius}/></g>)}
    <circle className="atom-nucleus-field" r={nucleus.boundaryRadius}/>
    {visibleNucleons.map((point, index) => { const id = `${point.kind[0]}-${nucleons.slice(0, index).filter(kind => kind === point.kind).length}`; return <g key={id} data-selected={selectedParticle === id} className={`atom-particle-entry atom-position atom-native-nucleon atom-${point.kind}`} style={{ "--atom-x": `${point.x}px`, "--atom-y": `${point.y}px` } as CSSProperties} onClick={event => { event.stopPropagation(); onParticleClick?.(point.kind, id); }}><circle className={`atom-particle atom-${point.kind}`} r={nucleus.particleRadius}/><ScientificParticleShading radius={nucleus.particleRadius}/><text>{point.kind === "proton" ? "+" : "n"}</text></g>; })}
    {nucleons.length > visibleNucleons.length && <text className="atom-overflow-count" y="6">+{nucleons.length - visibleNucleons.length}</text>}
  </g>;
}
