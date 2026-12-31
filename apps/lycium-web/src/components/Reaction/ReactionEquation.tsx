import { Minus, Plus, X } from "lucide-react";
import { speciesComposition } from "./reactionModel";
import { MAX_IONIC_CHARGE, MAX_REACTION_COEFFICIENT, type ChemicalPhase, type ReactionDocument, type ReactionSide, type ReactionSpecies } from "./reactionModel";

const PHASE_LABELS: Record<ChemicalPhase, string> = { solid: "s", liquid: "l", gas: "g", aqueous: "aq", unspecified: "" };

export function Formula({ formula }: { formula: string }) {
  return <span className="reaction-formula" aria-label={formula}>{formula.split(/[·.]/).map((section, sectionIndex) => { const hydrate = section.match(/^(\d+)(.+)$/); const body = hydrate ? hydrate[2] : section; return <span key={`${section}-${sectionIndex}`}>{sectionIndex > 0 && "·"}{hydrate?.[1]}{body.split(/(\d+)/).map((part, index) => /^\d+$/.test(part) ? <sub key={index}>{part}</sub> : part)}</span>; })}</span>;
}

export function ElementChips({ formula }: { formula: string }) {
  let composition;
  try { composition = speciesComposition({ id: "chips", formula, coefficient: 1, charge: 0, phase: "unspecified" }); } catch { return null; }
  const symbols = [...composition.counts.keys()].sort();
  if (!symbols.length) return null;
  return <span className="reaction-element-chips" aria-label={`Elements present: ${symbols.join(", ")}`}>{symbols.map(symbol => <span key={symbol} className={`reaction-element-chip is-${symbol}`} title={`${symbol} ×${composition.counts.get(symbol)}`}>{symbol}</span>)}</span>;
}

export function SpeciesNotation({ species, showCoefficient = true }: { species: ReactionSpecies; showCoefficient?: boolean }) {
  return <span className="reaction-species-notation">{showCoefficient && species.coefficient !== 1 && <b className="reaction-coefficient">{species.coefficient}</b>}<Formula formula={species.formula}/>{species.charge !== 0 && <sup>{Math.abs(species.charge) === 1 ? "" : Math.abs(species.charge)}{species.charge > 0 ? "+" : "−"}</sup>}{species.phase !== "unspecified" && <span className="reaction-phase">({PHASE_LABELS[species.phase]})</span>}</span>;
}

type Props = { document: ReactionDocument; readonly: boolean; allowFormulaEditing: boolean; allowCoefficientEditing: boolean; onChange: (next: ReactionDocument) => void };

export default function ReactionEquation({ document, readonly, allowFormulaEditing, allowCoefficientEditing, onChange }: Props) {
  const update = (side: ReactionSide, id: string, patch: Partial<ReactionSpecies>) => onChange({ ...document, [side === "reactant" ? "reactants" : "products"]: document[side === "reactant" ? "reactants" : "products"].map(entry => entry.id === id ? { ...entry, ...patch } : entry), quantityInputs: patch.formula !== undefined || patch.charge !== undefined ? document.quantityInputs.filter(input => input.speciesId !== id) : document.quantityInputs, particleQuantities: patch.formula !== undefined || patch.charge !== undefined ? Object.fromEntries(Object.entries(document.particleQuantities).filter(([key]) => key !== id)) : document.particleQuantities });
  const remove = (side: ReactionSide, id: string) => onChange({ ...document, [side === "reactant" ? "reactants" : "products"]: document[side === "reactant" ? "reactants" : "products"].filter(entry => entry.id !== id), quantityInputs: document.quantityInputs.filter(input => input.speciesId !== id), particleQuantities: Object.fromEntries(Object.entries(document.particleQuantities).filter(([key]) => key !== id)) });
  const add = (side: ReactionSide) => {
    const key = side === "reactant" ? "reactants" : "products";
    const id = `${side === "reactant" ? "r" : "p"}-${crypto.randomUUID()}`;
    onChange({ ...document, [key]: [...document[key], { id, formula: "H2", coefficient: 1, charge: 0, phase: "unspecified" }] });
  };
  const renderSide = (side: ReactionSide) => {
    const entries = document[side === "reactant" ? "reactants" : "products"];
    return <div className="reaction-equation-side" data-side={side}>{entries.map((entry, index) => <div className="reaction-species-editor" key={entry.id}>
      {index > 0 && <span className="reaction-plus" aria-hidden="true">+</span>}
      <div className="reaction-coefficient-stepper"><button disabled={readonly || !allowCoefficientEditing || entry.coefficient <= 1} aria-label={`Decrease ${entry.formula} coefficient`} onClick={() => update(side, entry.id, { coefficient: entry.coefficient - 1 })}><Minus size={12}/></button><input aria-label={`${entry.formula} coefficient`} type="number" min="1" max={MAX_REACTION_COEFFICIENT} step="1" value={entry.coefficient} readOnly={readonly || !allowCoefficientEditing} onChange={event => update(side, entry.id, { coefficient: Math.max(1, Math.min(MAX_REACTION_COEFFICIENT, Math.floor(Number(event.target.value)) || 1)) })}/><button disabled={readonly || !allowCoefficientEditing || entry.coefficient >= MAX_REACTION_COEFFICIENT} aria-label={`Increase ${entry.formula} coefficient`} onClick={() => update(side, entry.id, { coefficient: Math.min(MAX_REACTION_COEFFICIENT, entry.coefficient + 1) })}><Plus size={12}/></button></div>
      <ElementChips formula={entry.formula}/><input className="reaction-formula-input" aria-label={`${side} formula`} value={entry.formula} readOnly={readonly || !allowFormulaEditing} onChange={event => update(side, entry.id, { formula: event.target.value })}/>
      <select aria-label={`${entry.formula} physical state`} value={entry.phase} disabled={readonly || !allowFormulaEditing} onChange={event => update(side, entry.id, { phase: event.target.value as ChemicalPhase })}><option value="unspecified">Phase</option><option value="solid">s</option><option value="liquid">l</option><option value="gas">g</option><option value="aqueous">aq</option></select>
      <label className="reaction-charge-input">charge<input type="number" min={-MAX_IONIC_CHARGE} max={MAX_IONIC_CHARGE} step="1" value={entry.charge} readOnly={readonly || !allowFormulaEditing} onChange={event => update(side, entry.id, { charge: Math.max(-MAX_IONIC_CHARGE, Math.min(MAX_IONIC_CHARGE, Math.trunc(Number(event.target.value)) || 0)) })}/></label>
      {!readonly && allowFormulaEditing && <button className="reaction-remove-species" aria-label={`Remove ${entry.formula}`} onClick={() => remove(side, entry.id)}><X size={15}/></button>}
    </div>)}{!readonly && allowFormulaEditing && <button className="reaction-add-species" onClick={() => add(side)}><Plus size={15}/> Add {side}</button>}</div>;
  };
  return <div className="reaction-equation-editor">{renderSide("reactant")}<div className="reaction-arrow" aria-label="yields">→</div>{renderSide("product")}</div>;
}

export function DisplayEquation({ document }: { document: ReactionDocument }) {
  const side = (entries: ReactionSpecies[]) => entries.map((entry, index) => <span key={entry.id}>{index > 0 && <span className="reaction-display-plus"> + </span>}<SpeciesNotation species={entry}/></span>);
  return <div className="reaction-display-equation">{side(document.reactants)}<span className="reaction-display-arrow">→</span>{side(document.products)}</div>;
}
