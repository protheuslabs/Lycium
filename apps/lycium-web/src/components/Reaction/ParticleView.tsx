import { useEffect, useState, type CSSProperties } from "react";
import { Play, RotateCcw, Sparkles } from "lucide-react";
import MoleculeDiagram from "../Molecule/MoleculeDiagram";
import { verifiedCompound } from "../Molecule/compoundLibrary";
import { aggregateParticleSpecies, particleOutcome, type ReactionDocument, type ReactionSpecies } from "./reactionModel";
import { DisplayEquation, SpeciesNotation } from "./ReactionEquation";

type Props = { document: ReactionDocument; readonly: boolean; showResults: boolean; onChange: (next: ReactionDocument) => void };

function ParticleGlyph({ species, index }: { species: ReactionSpecies; index: number }) {
  const compound = verifiedCompound(species);
  return <div className="reaction-particle" data-representation={compound ? "molecule" : "formula"} style={{ "--particle-delay": `${index * 45}ms` } as CSSProperties} title={compound?.name ?? species.formula}>{compound ? <MoleculeDiagram document={compound.structure} label={`${compound.name} molecule`}/> : <span className="reaction-formula-particle"><SpeciesNotation species={species} showCoefficient={false}/><small>{species.phase === "solid" ? "solid formula unit" : species.phase === "aqueous" ? "aqueous species" : "formula unit"}</small></span>}</div>;
}

function Inventory({ label, species, quantities }: { label: string; species: ReactionSpecies[]; quantities: Record<string, number> }) {
  return <section className="reaction-inventory"><h3>{label}</h3><div className="reaction-inventory-species">{species.map(entry => { const quantity = Math.max(0, Math.floor(quantities[entry.id] ?? 0)); const shown = Math.min(quantity, 12); return <div className="reaction-inventory-group" key={entry.id}><div className="reaction-particle-label"><SpeciesNotation species={entry} showCoefficient={false}/><b>× {quantity}</b></div><div className="reaction-particle-cloud">{Array.from({ length: shown }, (_, index) => <ParticleGlyph key={index} species={entry} index={index}/>)}{quantity > shown && <span className="reaction-overflow">+{quantity - shown}</span>}</div></div>; })}</div></section>;
}

export default function ParticleView({ document, readonly, showResults, onChange }: Props) {
  const [hasReacted, setHasReacted] = useState(false);
  const reactionSignature = JSON.stringify([document.reactants.map(item => [item.formula, item.coefficient]), document.products.map(item => [item.formula, item.coefficient])]);
  useEffect(() => setHasReacted(false), [reactionSignature]);
  let outcome: ReturnType<typeof particleOutcome> | null = null;
  try { outcome = particleOutcome(document); } catch { outcome = null; }
  const reactantGroups = aggregateParticleSpecies(document.reactants, document.particleQuantities), productGroups = aggregateParticleSpecies(document.products);
  const reactants = reactantGroups.map(group => group.species), products = productGroups.map(group => group.species);
  const initial = Object.fromEntries(reactantGroups.map(group => [group.species.id, group.quantity]));
  const updateQuantity = (memberIds: string[], amount: number) => { const [primary, ...duplicates] = memberIds; setHasReacted(false); onChange({ ...document, particleQuantities: { ...document.particleQuantities, [primary]: Math.max(0, Math.min(999, Math.floor(amount) || 0)), ...Object.fromEntries(duplicates.map(id => [id, 0])) } }); };
  const reset = () => { setHasReacted(false); onChange({ ...document, particleQuantities: Object.fromEntries(document.reactants.map(item => [item.id, 0])) }); };
  const canRevealOutcome = Boolean(outcome?.valid) || !showResults;
  return <div className="reaction-particle-view"><div className="reaction-particle-header"><div><span>Particle view</span><h2>See ratios, products, and leftovers</h2></div><DisplayEquation document={document}/></div>
    <div className="reaction-particle-canvas">
      <Inventory label={hasReacted ? "Reactants remaining" : "Initial reactants"} species={reactants} quantities={hasReacted && showResults && outcome?.valid ? outcome.remaining : initial}/><div className="reaction-process-arrow"><span>→</span><small>{hasReacted && showResults && outcome?.valid ? `${outcome.batches} complete batch${outcome.batches === 1 ? "" : "es"}` : "ready to react"}</small></div><Inventory label="Products formed" species={products} quantities={hasReacted && showResults && outcome?.valid ? outcome.products : {}}/>
    </div>
    <div className="reaction-particle-controls"><div className="reaction-quantity-controls">{reactantGroups.map(group => <label key={group.species.id}><SpeciesNotation species={group.species} showCoefficient={false}/><span>Initial particles</span><input type="number" min="0" max="999" value={group.quantity} readOnly={readonly} onChange={event => updateQuantity(group.memberIds, Number(event.target.value))}/></label>)}</div><div className="reaction-particle-actions">{hasReacted && <button className="reaction-secondary-action" onClick={() => setHasReacted(false)}><RotateCcw size={16}/> Show initial</button>}{!readonly && <button className="reaction-secondary-action" onClick={reset}><RotateCcw size={16}/> Clear amounts</button>}<button className="reaction-primary-action" disabled={!canRevealOutcome} onClick={() => setHasReacted(true)}><Play size={16}/> React</button></div></div>
    {showResults && hasReacted && <div className="reaction-particle-result">{outcome?.valid ? <><Sparkles size={18}/><span><b>{outcome.batches}</b> complete reaction batches. {outcome.exactProportions ? "Reactants are in exact stoichiometric proportion." : <>Limiting: {outcome.limiting.map(id => document.reactants.find(item => item.id === id)?.formula).join(", ") || "none"}.</>}</span></> : <span>Balance the equation to run the particle model.</span>}</div>}
    <p className="reaction-model-note">Simplified inventory model: particles represent stoichiometric amounts, not a reaction mechanism or molecular dynamics simulation.</p>
  </div>;
}
