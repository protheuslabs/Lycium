"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy } from "lucide-react";
import type { UtilityComponentProps } from "./utilityRegistry";
import { balanceEquation, calculateMolarity, molarMass, moleMass, solveDilution } from "./chemistryUtilityModel";
import { parseReactionText } from "../Reaction/reactionModel";

function Result({ children, copy }: { children: string; copy?: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output>{copy && <button type="button" aria-label="Copy result" onClick={() => void navigator.clipboard?.writeText(copy)}><Copy size={16}/></button>}</div>; }
function Field({ label, value, onChange, unit, placeholder }: { label: string; value: string; onChange: (value: string) => void; unit?: string; placeholder?: string }) { return <label className="utility-chem-field"><span>{label}{unit ? ` (${unit})` : ""}</span><input inputMode="decimal" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder ?? "0"}/></label>; }
export function MolarMassUtility({ initialInput = "H2O" }: UtilityComponentProps) {
  const [formula, setFormula] = useState(initialInput || "H2O");
  useEffect(() => setFormula(initialInput || "H2O"), [initialInput]);
  let result = "—", error = ""; try { result = `${molarMass(formula).toFixed(3)} g/mol`; } catch (cause) { error = cause instanceof Error ? cause.message : "Invalid formula."; }
  return <div className="utility-chemistry"><Field label="Chemical formula" value={formula} onChange={setFormula} placeholder="e.g. Ca(OH)2"/><Result copy={result}>{result}</Result>{error && <p role="alert">{error}</p>}<small>Calculated from Lycium’s element atomic-weight data.</small></div>;
}
export function MoleMassUtility({ initialInput = "H2O" }: UtilityComponentProps) {
  const [formula, setFormula] = useState(initialInput || "H2O"), [value, setValue] = useState(() => String(molarMass(initialInput || "H2O"))), [mode, setMode] = useState<"mass"|"moles"|"particles">("mass");
  useEffect(() => setFormula(initialInput || "H2O"), [initialInput]);
  let result = "—", calculationError = ""; try { const data = moleMass(formula, Number(value), mode); result = `${data.moles.toPrecision(5)} mol · ${data.mass.toPrecision(5)} g · ${data.particles.toPrecision(5)} particles`; } catch (cause) { calculationError = cause instanceof Error ? cause.message : "Check inputs."; }
  return <div className="utility-chemistry"><Field label="Formula" value={formula} onChange={setFormula}/><label className="utility-chem-field"><span>Convert from</span><select value={mode} onChange={event => setMode(event.target.value as typeof mode)}><option value="mass">Mass (g)</option><option value="moles">Amount (mol)</option><option value="particles">Particles</option></select></label><Field label="Amount" value={value} onChange={setValue}/><Result copy={result}>{result}</Result>{calculationError && <p role="alert">{calculationError}</p>}<small>Uses Avogadro’s constant 6.02214076 × 10²³ mol⁻¹.</small></div>;
}
export function MolarityUtility() {
  const [moles, setMoles] = useState("0.5"), [liters, setLiters] = useState("1");
  let result = "—", calculationError = ""; try { result = `${calculateMolarity(Number(moles), Number(liters)).toPrecision(5)} mol/L`; } catch (cause) { calculationError = cause instanceof Error ? cause.message : "Check inputs."; }
  return <div className="utility-chemistry"><Field label="Solute amount" unit="mol" value={moles} onChange={setMoles}/><Field label="Solution volume" unit="L" value={liters} onChange={setLiters}/><Result copy={result}>{result}</Result>{calculationError && <p role="alert">{calculationError}</p>}<small>Molarity = amount of solute ÷ solution volume.</small></div>;
}
export function DilutionUtility() {
  const [fields, setFields] = useState(["1", "", "0.1", "1"]);
  let result = "—", error = ""; try { const unknown = fields.findIndex(value => value === ""); const answer = solveDilution(fields.map(value => value === "" ? null : Number(value)) as [number|null,number|null,number|null,number|null]); result = `${["C₁","V₁","C₂","V₂"][unknown]} = ${answer.toPrecision(5)}`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check inputs."; }
  return <div className="utility-chemistry utility-chem-grid">{fields.map((value, index) => <Field key={index} label={["Initial concentration","Initial volume","Final concentration","Final volume"][index]!} unit={index % 2 ? "L" : "mol/L"} value={value} onChange={next => setFields(old => old.map((item, i) => i === index ? next : item))} placeholder="Unknown"/>)}<Result copy={result}>{result}</Result>{error && <p role="alert">{error}</p>}<small>Uses C₁V₁ = C₂V₂; leave exactly one field blank.</small></div>;
}
export function EquationBalancerUtility() {
  const [equation, setEquation] = useState("H2 + O2 -> H2O");
  const result = useMemo(() => balanceEquation(equation), [equation]);
  const balanced = Array.isArray(result) ? result : null;
  let display = balanced ? "" : (result as {error:string}).error;
  if (balanced) {
    try {
      const document = parseReactionText(equation);
      const all = [...document.reactants, ...document.products];
      const side = (items: typeof all, offset: number) => items.map((item, index) => `${balanced[offset + index] === 1 ? "" : balanced[offset + index]}${item.formula.replace(/\d+/g, value => [...value].map(digit => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)]).join("") )}`).join(" + ");
      display = `${side(document.reactants, 0)} → ${side(document.products, document.reactants.length)}`;
    } catch { display = "Enter a valid equation."; }
  }
  return <div className="utility-chemistry"><Field label="Unbalanced equation" value={equation} onChange={setEquation} placeholder="H2 + O2 -> H2O"/><Result copy={display}>{display}</Result><small>Balances atoms and ionic charge using the existing Reaction Studio solver.</small></div>;
}
