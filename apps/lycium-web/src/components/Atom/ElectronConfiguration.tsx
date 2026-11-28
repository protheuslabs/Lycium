"use client";

import type { DragEvent } from "react";
import type { AtomAssistance } from "./atomConfig";
import { fullConfiguration, groundStateOrbitals, nobleGasConfiguration, orbitalElectronCount, SUBSHELL_DEFINITIONS, subshellDefinition, type AtomicDocument, type ElectronSpin, type OrbitalOccupancy, type SubshellLabel } from "./atomicModel";
import { validateOrbitals } from "./atomicValidation";

type Props = { document: AtomicDocument; assistance: AtomAssistance; readonly?: boolean; onChange: (document: AtomicDocument) => void };
const MINIMUM_SUBSHELL_COUNT = 8;

function normalizeOrbitals(document: AtomicDocument) {
  const source = new Map(document.orbitals.map(item => [item.subshell, item]));
  const highestOccupied = Math.max(-1, ...document.orbitals.filter(item => item.orbitals.some(box => box.length)).map(item => SUBSHELL_DEFINITIONS.findIndex(definition => definition.label === item.subshell)));
  const displayCount = Math.min(SUBSHELL_DEFINITIONS.length, Math.max(MINIMUM_SUBSHELL_COUNT, highestOccupied + 2));
  return SUBSHELL_DEFINITIONS.slice(0,displayCount).map(({ label }) => source.get(label) ?? { subshell: label, orbitals: Array.from({ length: subshellDefinition(label)!.orbitals }, () => []) });
}

function mergeOrbitalChange(source: OrbitalOccupancy[], changed: OrbitalOccupancy) {
  const byLabel = new Map(source.map(item => [item.subshell,item]));
  if (changed.orbitals.some(box => box.length)) byLabel.set(changed.subshell,changed);
  else byLabel.delete(changed.subshell);
  return SUBSHELL_DEFINITIONS.flatMap(item => byLabel.has(item.label) ? [byLabel.get(item.label)!] : []);
}

export default function ElectronConfiguration({ document, assistance, readonly = false, onChange }: Props) {
  const orbitals = normalizeOrbitals(document);
  const validation = validateOrbitals(document.orbitals, assistance.immediateFeedback ? { groundStateFor: { protons: document.protons, electrons: orbitalElectronCount(document.orbitals) } } : {});
  const update = (subshell: SubshellLabel, orbitalIndex: number, spin?: ElectronSpin) => {
    if (readonly) return;
    const changed = orbitals.find(item => item.subshell === subshell)!;
    const nextChanged = { ...changed, orbitals:changed.orbitals.map((orbital,index) => {
      if (index !== orbitalIndex) return orbital;
      if (spin) return orbital.includes(spin) || orbital.length >= 2 ? orbital : [...orbital, spin];
      return orbital.length === 0 ? ["up" as const] : orbital.length === 1 ? [orbital[0], orbital[0] === "up" ? "down" as const : "up" as const] : [];
    }) };
    const next = mergeOrbitalChange(document.orbitals,nextChanged);
    if (assistance.enforceOrbitalRules && validateOrbitals(next).status === "invalid") return;
    onChange({ ...document, orbitals:next, electrons:orbitalElectronCount(next), orbitalSource:"manual" });
  };
  const drop = (event: DragEvent<HTMLButtonElement>, subshell: SubshellLabel, index: number) => { event.preventDefault(); const spin = event.dataTransfer.getData("application/x-electron-spin") as ElectronSpin; if (spin === "up" || spin === "down") update(subshell,index,spin); };
  const fillGround = () => { const ground = groundStateOrbitals(document.protons, document.electrons); if (ground.status === "supported") onChange({ ...document, orbitals:ground.orbitals, orbitalSource:"generated" }); };
  return <div className="electron-config-layout">
    <div className="electron-config-main">
      <div className="electron-palette" aria-label="Electron palette">{(["up","down"] as const).map(spin => <button key={spin} disabled={readonly} draggable={!readonly} onDragStart={event => event.dataTransfer.setData("application/x-electron-spin",spin)}>{spin === "up" ? "↑" : "↓"} electron</button>)}{assistance.fillGroundState && !readonly && <button onClick={fillGround}>Fill ground state</button>}</div>
      <div className="orbital-diagram">{orbitals.map(subshell => <section key={subshell.subshell}><h3>{subshell.subshell}</h3><div>{subshell.orbitals.map((orbital,index) => <button key={index} aria-label={`${subshell.subshell} orbital ${index + 1}`} disabled={readonly} onClick={() => update(subshell.subshell,index)} onDragOver={event => event.preventDefault()} onDrop={event => drop(event,subshell.subshell,index)}>{orbital.map(spin => spin === "up" ? "↑" : "↓").join("") || <span>·</span>}{assistance.showOrbitalCapacity && <small>{orbital.length}/2</small>}</button>)}</div></section>)}</div>
    </div>
    <aside className="electron-config-inspector"><h2>Representations</h2>{assistance.displayElectronConfiguration ? <dl><div><dt>Full configuration</dt><dd>{fullConfiguration(document.orbitals)}</dd></div><div><dt>Noble-gas shorthand</dt><dd>{nobleGasConfiguration(document.orbitals)}</dd></div><div><dt>Total electrons</dt><dd>{orbitalElectronCount(document.orbitals)}</dd></div></dl> : <p>Configuration representations are hidden.</p>}{assistance.showWarnings && <div className="atom-validation" data-status={validation.status}><strong>{validation.status === "valid" ? "Configuration is consistent" : validation.status === "unsupported" ? "Validation unavailable" : "Check the configuration"}</strong>{validation.issues.map(issue => <span key={issue}>{issue}</span>)}</div>}</aside>
  </div>;
}
