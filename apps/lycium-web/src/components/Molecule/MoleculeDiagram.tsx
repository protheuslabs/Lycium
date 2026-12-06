import React, { type CSSProperties } from "react";
import ScientificParticleShading from "../Sandbox/ScientificParticleShading";
import type { MoleculeDisplayMode } from "./moleculeAppearance";
import type { MoleculeDocument } from "./moleculeModel";
import { moleculeDiagramGeometry } from "./moleculeDiagramGeometry";
import "./moleculeDiagram.css";

export default function MoleculeDiagram({ document, label, displayMode = "model", className = "" }: { document: MoleculeDocument; label?: string; displayMode?: MoleculeDisplayMode; className?: string }) {
  const geometry=moleculeDiagramGeometry(document,displayMode),{bounds}=geometry;
  return <svg className={`molecule-diagram ${className}`.trim()} viewBox={`${bounds.minX} ${bounds.minY} ${bounds.maxX-bounds.minX} ${bounds.maxY-bounds.minY}`} role="img" aria-label={label ?? "Molecular structure"} data-display-mode={displayMode}>
    <g className="molecule-diagram-bond">{geometry.bonds.map(line=><line key={line.id} {...line}/>)}</g>
    {geometry.atoms.map(({atom,visual})=><g key={atom.id} className="molecule-diagram-atom" transform={`translate(${atom.x} ${atom.y})`} style={{ "--atom-color": visual.color, "--atom-label-color": visual.labelColor } as CSSProperties}><circle r={visual.radius} className="molecule-diagram-body"/><ScientificParticleShading radius={visual.radius}/><text textAnchor="middle" dominantBaseline="central">{atom.element}</text></g>)}
  </svg>;
}
