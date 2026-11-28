"use client";

import type { DragEvent } from "react";
import type { AtomAssistance } from "./atomConfig";
import { fullConfiguration, groundStateOrbitals, nobleGasConfiguration, orbitalElectronCount, subshellDefinition, type AtomicDocument, type ElectronSpin, type SubshellLabel } from "./atomicModel";
import { validateOrbitals } from "./atomicValidation";

type Props = { document: AtomicDocument; assistance: AtomAssistance; readonly?: boolean; onChange: (document: AtomicDocument) => void };
const DISPLAY_SUBSHELLS: SubshellLabel[] = ["1s","2s","2p","3s","3p","4s","3d","4p"];

function normalizeOrbitals(document: AtomicDocument) {
  const source = new Map(document.orbitals.map(item => [item.subshell, item]));
  return DISPLAY_SUBSHELLS.map(label => source.get(label) ?? { subshell: label, orbitals: Array.from({ length: subshellDefinition(label)!.orbitals }, () => []) });
}

export default function ElectronConfiguration({ document, assistance, readonly = false, onChange }: Props) {
  const orbitals = normalizeOrbitals(document);
  const validation = validateOrbitals(orbitals, assistance.immediateFeedback ? { groundStateFor: { protons: document.protons, electrons: orbitalElectronCount(orbitals) } } : {});
  const update = (subshell: SubshellLabel, orbitalIndex: number, spin?: ElectronSpin) => {
    if (readonly) return;
    const next = orbitals.map(item => item.subshell !== subshell ? item : { ...item, orbitals:item.orbitals.map((orbital,index) => {
      if (index !== orbitalIndex) return orbital;
      if (spin) return orbital.includes(spin) || orbital.length >= 2 ? orbital : [...orbital, spin];
      return orbital.length === 0 ? ["up" as const] : orbital.length === 1 ? [orbital[0], orbital[0] === "up" ? "down" as const : "up" as const] : [];
    }) });
    if (assistance.enforceOrbitalRules && validateOrbitals(next).status === "invalid") return;
    onChange({ ...document, orbitals:next, electrons:orbitalElectronCount(next), orbitalSource:"manual" });
  };
  const drop = (event: DragEvent<HTMLButtonElement>, subshell: SubshellLabel, index: number) => { event.preventDefault(); const spin = event.dataTransfer.getData("application/x-electron-spin") as ElectronSpin; if (spin === "up" || spin === "down") update(subshell,index,spin); };
  const fillGround = () => { const ground = groundStateOrbitals(document.protons, document.electrons); if (ground.status === "supported") onChange({ ...document, orbitals:ground.orbitals, orbitalSource:"generated" }); };
  return <div className="electron-config-layout">
    <div className="electron-config-main">
      <div className="electron-palette" aria-label="Electron palette">{(["up","down"] as const).map(spin => <button key={spin} draggable={!readonly} onDragStart={event => event.dataTransfer.setData("application/x-electron-spin",spin)}>{spin === "up" ? "↑" : "↓"} electron</button>)}{assistance.fillGroundState && <button onClick={fillGround}>Fill ground state</button>}</div>
      <div className="orbital-diagram">{orbitals.map(subshell => <section key={subshell.subshell}><h3>{subshell.subshell}</h3><div>{subshell.orbitals.map((orbital,index) => <button key={index} aria-label={`${subshell.subshell} orbital ${index + 1}`} disabled={readonly} onClick={() => update(subshell.subshell,index)} onDragOver={event => event.preventDefault()} onDrop={event => drop(event,subshell.subshell,index)}>{orbital.map(spin => spin === "up" ? "↑" : "↓").join("") || <span>·</span>}{assistance.showOrbitalCapacity && <small>{orbital.length}/2</small>}</button>)}</div></section>)}</div>
    </div>
    <aside className="electron-config-inspector"><h2>Representations</h2>{assistance.displayElectronConfiguration ? <dl><div><dt>Full configuration</dt><dd>{fullConfiguration(orbitals)}</dd></div><div><dt>Noble-gas shorthand</dt><dd>{nobleGasConfiguration(orbitals)}</dd></div><div><dt>Total electrons</dt><dd>{orbitalElectronCount(orbitals)}</dd></div></dl> : <p>Configuration representations are hidden.</p>}{assistance.showWarnings && <div className="atom-validation" data-status={validation.status}><strong>{validation.status === "valid" ? "Configuration is consistent" : validation.status === "unsupported" ? "Validation unavailable" : "Check the configuration"}</strong>{validation.issues.map(issue => <span key={issue}>{issue}</span>)}</div>}</aside>
  </div>;
}
