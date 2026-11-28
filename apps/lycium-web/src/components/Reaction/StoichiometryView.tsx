import { Calculator, FlaskConical } from "lucide-react";
import { percentYield, reactionConservation, speciesComposition, stoichiometricOutcome, type ReactionDocument, type ReactionQuantityInput } from "./reactionModel";
import { DisplayEquation, Formula } from "./ReactionEquation";

type Props = { document: ReactionDocument; readonly: boolean; showCalculations: boolean; onChange: (next: ReactionDocument) => void };

const format = (value: number | null, digits = 5) => value === null || !Number.isFinite(value) ? "—" : Number(value.toPrecision(digits)).toString();

export default function StoichiometryView({ document, readonly, showCalculations, onChange }: Props) {
  let result: ReturnType<typeof stoichiometricOutcome>;
  try { result = stoichiometricOutcome(document); } catch { result = { valid: false, reason: "Enter valid chemical formulas." }; }
  const setInput = (speciesId: string, patch: Partial<ReactionQuantityInput>) => {
    const existing = document.quantityInputs.find(input => input.speciesId === speciesId && input.role === "initial");
    const next: ReactionQuantityInput = { speciesId, amount: existing?.amount ?? 0, unit: existing?.unit ?? "mol", role: "initial", ...patch };
    onChange({ ...document, quantityInputs: [...document.quantityInputs.filter(input => !(input.speciesId === speciesId && input.role === "initial")), next] });
  };
  const actual = document.quantityInputs.find(input => input.role === "actual-yield");
  const productRow = result.valid ? result.rows.find(row => row.side === "product") : null;
  const theoreticalGrams = productRow ? productRow.producedMoles * productRow.molarMass : 0;
  const setActual = (amount: number) => onChange({ ...document, quantityInputs: [...document.quantityInputs.filter(input => input.role !== "actual-yield"), { speciesId: document.products[0]?.id ?? "", amount, unit: "g", role: "actual-yield" }] });
  const balanced = (() => { try { return reactionConservation(document).balanced; } catch { return false; } })();
  return <div className="reaction-stoich-view"><header className="reaction-stoich-header"><div><span>Stoichiometry</span><h2>Connect particle ratios to measurable quantities</h2></div><DisplayEquation document={document}/></header>
    {!balanced && <p className="reaction-warning-panel">Balance the equation before calculating stoichiometric quantities.</p>}
    <div className="reaction-table-wrap"><table className="reaction-quantity-table"><thead><tr><th>Property</th>{[...document.reactants, ...document.products].map(item => <th key={item.id}><Formula formula={item.formula}/></th>)}</tr></thead><tbody>
      <tr><th>Coefficient</th>{[...document.reactants, ...document.products].map(item => <td key={item.id}>{item.coefficient}</td>)}</tr>
      <tr><th>Molar mass (g/mol)</th>{[...document.reactants, ...document.products].map(item => <td key={item.id}>{(() => { try { return format(speciesComposition(item).molarMass); } catch { return "—"; } })()}</td>)}</tr>
      <tr className="reaction-input-row"><th>Initial amount</th>{[...document.reactants, ...document.products].map(item => { const input = document.quantityInputs.find(candidate => candidate.speciesId === item.id && candidate.role === "initial"); return <td key={item.id}><div className="reaction-amount-input"><input aria-label={`${item.formula} initial amount`} type="number" min="0" step="any" value={input?.amount ?? ""} readOnly={readonly || document.products.some(product => product.id === item.id)} placeholder={document.products.some(product => product.id === item.id) ? "0" : "—"} onChange={event => setInput(item.id, { amount: Number(event.target.value) })}/><select aria-label={`${item.formula} initial unit`} value={input?.unit ?? "mol"} disabled={readonly || document.products.some(product => product.id === item.id)} onChange={event => setInput(item.id, { unit: event.target.value as ReactionQuantityInput["unit"] })}><option value="mol">mol</option><option value="g">g</option><option value="particles">particles</option></select></div></td>; })}</tr>
      <tr><th>Initial moles</th>{[...document.reactants, ...document.products].map(item => <td key={item.id}>{result.valid ? format(result.rows.find(row => row.species.id === item.id)?.initialMoles ?? null) : "—"}</td>)}</tr>
      <tr><th>Change (mol)</th>{[...document.reactants, ...document.products].map(item => <td key={item.id}>{result.valid ? format(result.rows.find(row => row.species.id === item.id)?.changeMoles ?? null) : "—"}</td>)}</tr>
      <tr><th>Final moles</th>{[...document.reactants, ...document.products].map(item => <td key={item.id}>{result.valid ? format(result.rows.find(row => row.species.id === item.id)?.finalMoles ?? null) : "—"}</td>)}</tr>
    </tbody></table></div>
    {showCalculations && <div className="reaction-calculation-summary">{result.valid ? <><section><FlaskConical size={19}/><div><span>Reaction extent</span><strong>{format(result.extent)} mol</strong></div></section><section><Calculator size={19}/><div><span>Limiting reactant</span><strong>{result.limiting.map(id => document.reactants.find(item => item.id === id)?.formula).join(", ")}</strong></div></section><section><div><span>Theoretical {document.products[0]?.formula ?? "product"}</span><strong>{format(theoreticalGrams)} g</strong></div></section></> : <p>{result.reason}</p>}</div>}
    {showCalculations && document.products.length > 0 && <div className="reaction-yield-panel"><label>Actual yield <span><input type="number" min="0" step="any" value={actual?.amount ?? ""} readOnly={readonly} onChange={event => setActual(Number(event.target.value))}/> g</span></label><div><span>Percent yield</span><strong>{format(percentYield(actual?.amount ?? -1, theoreticalGrams), 4)}{percentYield(actual?.amount ?? -1, theoreticalGrams) !== null ? "%" : ""}</strong></div></div>}
    <p className="reaction-model-note">Assumes complete stoichiometric conversion. This workspace does not predict feasibility, equilibrium, kinetics, or thermodynamics.</p>
  </div>;
}
