import { RotateCcw, Sparkles } from "lucide-react";
import { getElement } from "../../chemistry-core";
import { particleOutcome, speciesComposition, type ReactionDocument, type ReactionSpecies } from "./reactionModel";
import { DisplayEquation, Formula } from "./ReactionEquation";

type Props = { document: ReactionDocument; readonly: boolean; showResults: boolean; onChange: (next: ReactionDocument) => void };

const COLORS: Record<string, string> = { H: "#e6edf7", C: "#58677b", N: "#4f7ee8", O: "#e45858", F: "#4ba879", P: "#e2a64b", S: "#e4c84d", Cl: "#4cb982", Br: "#a95a45", I: "#8c67bc", Na: "#9b78dd", Mg: "#72a8dd", Al: "#95a7b5", Fe: "#c4794f", Ag: "#aab5c1" };

function ParticleGlyph({ species, index }: { species: ReactionSpecies; index: number }) {
  let symbols: string[] = [];
  try { speciesComposition(species).counts.forEach((count, symbol) => { symbols.push(...Array.from({ length: Math.min(count, 5) }, () => symbol)); }); } catch { symbols = ["?"]; }
  symbols = symbols.slice(0, 7);
  const radius = symbols.length > 4 ? 11 : 14;
  return <div className="reaction-particle" style={{ "--particle-delay": `${index * 45}ms` } as React.CSSProperties} title={species.formula}>
    <svg viewBox="0 0 76 58" aria-hidden="true"><defs><radialGradient id={`reaction-sphere-${species.id}-${index}`} cx="28%" cy="22%" r="78%"><stop offset="0" stopColor="#fff" stopOpacity=".82"/><stop offset=".28" stopColor="#fff" stopOpacity=".18"/><stop offset="1" stopColor="#020617" stopOpacity=".4"/></radialGradient></defs>{symbols.map((symbol, atomIndex) => { const angle = atomIndex * Math.PI * 2 / Math.max(1, symbols.length), spread = symbols.length === 1 ? 0 : 16; const x = 38 + Math.cos(angle) * spread, y = 29 + Math.sin(angle) * spread; const base = COLORS[symbol] ?? "#7d94ad"; return <g key={`${symbol}-${atomIndex}`}><circle cx={x} cy={y} r={radius} fill={base} stroke="color-mix(in srgb, #111827 28%, transparent)"/><circle cx={x} cy={y} r={radius} fill={`url(#reaction-sphere-${species.id}-${index})`}/><text x={x} y={y + 4} textAnchor="middle">{getElement(symbol)?.symbol ?? symbol}</text></g>; })}</svg>
  </div>;
}

function Inventory({ label, species, quantities }: { label: string; species: ReactionSpecies[]; quantities: Record<string, number> }) {
  return <section className="reaction-inventory"><h3>{label}</h3><div className="reaction-inventory-species">{species.map(entry => { const quantity = Math.max(0, Math.floor(quantities[entry.id] ?? 0)); const shown = Math.min(quantity, 12); return <div className="reaction-inventory-group" key={entry.id}><div className="reaction-particle-label"><Formula formula={entry.formula}/><b>× {quantity}</b></div><div className="reaction-particle-cloud">{Array.from({ length: shown }, (_, index) => <ParticleGlyph key={index} species={entry} index={index}/>)}{quantity > shown && <span className="reaction-overflow">+{quantity - shown}</span>}</div></div>; })}</div></section>;
}

export default function ParticleView({ document, readonly, showResults, onChange }: Props) {
  let outcome: ReturnType<typeof particleOutcome> | null = null;
  try { outcome = particleOutcome(document); } catch { outcome = null; }
  const initial = Object.fromEntries(document.reactants.map(item => [item.id, document.particleQuantities[item.id] ?? 0]));
  const updateQuantity = (id: string, amount: number) => onChange({ ...document, particleQuantities: { ...document.particleQuantities, [id]: Math.max(0, Math.min(999, Math.floor(amount) || 0)) } });
  const reset = () => onChange({ ...document, particleQuantities: Object.fromEntries(document.reactants.map(item => [item.id, 0])) });
  return <div className="reaction-particle-view"><div className="reaction-particle-header"><div><span>Particle view</span><h2>See ratios, products, and leftovers</h2></div><DisplayEquation document={document}/></div>
    <div className="reaction-particle-canvas">
      <Inventory label="Reactants" species={document.reactants} quantities={showResults && outcome?.valid ? outcome.remaining : initial}/><div className="reaction-process-arrow"><span>→</span><small>{showResults && outcome?.valid ? `${outcome.batches} complete batch${outcome.batches === 1 ? "" : "es"}` : "complete reaction batches"}</small></div><Inventory label="Products" species={document.products} quantities={showResults && outcome?.valid ? outcome.products : {}}/>
    </div>
    <div className="reaction-particle-controls"><div className="reaction-quantity-controls">{document.reactants.map(entry => <label key={entry.id}><Formula formula={entry.formula}/><span>Initial particles</span><input type="number" min="0" max="999" value={document.particleQuantities[entry.id] ?? 0} readOnly={readonly} onChange={event => updateQuantity(entry.id, Number(event.target.value))}/></label>)}</div>{!readonly && <button className="reaction-secondary-action" onClick={reset}><RotateCcw size={16}/> Reset quantities</button>}</div>
    {showResults && <div className="reaction-particle-result">{outcome?.valid ? <><Sparkles size={18}/><span><b>{outcome.batches}</b> complete reaction batches. Limiting: {outcome.limiting.map(id => document.reactants.find(item => item.id === id)?.formula).join(", ") || "none"}.</span></> : <span>Balance the equation to run the particle model.</span>}</div>}
    <p className="reaction-model-note">Simplified inventory model: particles represent stoichiometric amounts, not a reaction mechanism or molecular dynamics simulation.</p>
  </div>;
}
