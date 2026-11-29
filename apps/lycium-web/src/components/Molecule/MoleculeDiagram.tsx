import type { CSSProperties } from "react";
import ScientificParticleShading from "../Sandbox/ScientificParticleShading";
import { atomVisual, type MoleculeDisplayMode } from "./moleculeAppearance";
import type { BondOrder, MoleculeDocument } from "./moleculeModel";
import "./moleculeDiagram.css";

const bondOffsets = (order: BondOrder) => order === 1 ? [0] : order === 2 ? [-3.5, 3.5] : [-6, 0, 6];

export default function MoleculeDiagram({ document, label, displayMode = "model", className = "" }: { document: MoleculeDocument; label?: string; displayMode?: MoleculeDisplayMode; className?: string }) {
  const xs = document.atoms.map(atom => atom.x), ys = document.atoms.map(atom => atom.y);
  const minimumX = Math.min(...xs, 0) - 42, maximumX = Math.max(...xs, 0) + 42, minimumY = Math.min(...ys, 0) - 42, maximumY = Math.max(...ys, 0) + 42;
  return <svg className={`molecule-diagram ${className}`.trim()} viewBox={`${minimumX} ${minimumY} ${maximumX - minimumX} ${maximumY - minimumY}`} role="img" aria-label={label ?? "Molecular structure"} data-display-mode={displayMode}>
    {document.bonds.map(link => { const source = document.atoms.find(atom => atom.id === link.source), target = document.atoms.find(atom => atom.id === link.target); if (!source || !target) return null; const dx = target.x - source.x, dy = target.y - source.y, length = Math.hypot(dx, dy) || 1, ux = dx / length, uy = dy / length, nx = -uy, ny = ux, sourceRadius = atomVisual(source.element, displayMode).radius, targetRadius = atomVisual(target.element, displayMode).radius; const x1 = source.x + ux * sourceRadius, y1 = source.y + uy * sourceRadius, x2 = target.x - ux * targetRadius, y2 = target.y - uy * targetRadius; return <g key={link.id} className="molecule-diagram-bond">{bondOffsets(link.order).map(offset => <line key={offset} x1={x1 + nx * offset} y1={y1 + ny * offset} x2={x2 + nx * offset} y2={y2 + ny * offset}/>)}</g>; })}
    {document.atoms.map(atom => { const visual = atomVisual(atom.element, displayMode); return <g key={atom.id} className="molecule-diagram-atom" transform={`translate(${atom.x} ${atom.y})`} style={{ "--atom-color": visual.color, "--atom-label-color": visual.labelColor } as CSSProperties}><circle r={visual.radius} className="molecule-diagram-body"/><ScientificParticleShading radius={visual.radius}/><text textAnchor="middle" dominantBaseline="central">{atom.element}</text></g>; })}
  </svg>;
}
