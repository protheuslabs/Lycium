"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Copy } from "lucide-react";
import type { UtilityComponentProps } from "./utilityRegistry";
import { balanceEquation, calculateMassMolarity, calculateMolarity, molarMass, moleMass, reactionAtomCountComparison, formatBalancedEquation, parseMolarMassFormula, solveDilutionWithUnits, type LabVolumeUnit } from "./chemistryUtilityModel";
import { getElement } from "../../chemistry-core";

function Result({ children, copy }: { children: string; copy?: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output>{copy && <button type="button" aria-label="Copy result" onClick={() => void navigator.clipboard?.writeText(copy)}><Copy size={16}/></button>}</div>; }
function Field({ label, value, onChange, unit, placeholder, text = false }: { label: string; value: string; onChange: (value: string) => void; unit?: string; placeholder?: string; text?: boolean }) { return <label className="utility-chem-field"><span>{label}{unit ? ` (${unit})` : ""}</span><input inputMode={text ? "text" : "decimal"} value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder ?? "0"}/></label>; }
export function MolarMassUtility({ initialInput = "H2O" }: UtilityComponentProps) {
  const [formula, setFormula] = useState(initialInput || "H2O");
  useEffect(() => setFormula(initialInput || "H2O"), [initialInput]);
  let result = "—", error = "", contributions: {symbol:string;count:number;mass:number;percent:number}[]=[]; try { const parsed=parseMolarMassFormula(formula);result = `${parsed.molarMass.toFixed(3)} g/mol`;contributions=[...parsed.counts].map(([symbol,count])=>{const element=getElement(symbol)!;const mass=element.atomicWeight.value*count;return{symbol,count,mass,percent:mass/parsed.molarMass*100}}).sort((a,b)=>b.mass-a.mass); } catch (cause) { error = cause instanceof Error ? cause.message : "Invalid formula."; }
  return <div className="utility-chemistry"><Field label="Chemical formula" value={formula} onChange={setFormula} placeholder="e.g. Ca(OH)2" text/><Result copy={error ? undefined : result}>{result}</Result>{error && <p role="alert">{error}</p>}{!error&&<div className="utility-mass-breakdown" aria-label="Element mass contribution breakdown">{contributions.map((item,index)=><div className="utility-mass-row" key={item.symbol}><div><strong>{item.symbol}</strong><span>{item.count} atom{item.count===1?"":"s"} · {item.mass.toFixed(3)} g/mol · {item.percent.toFixed(1)}%</span></div><div className="utility-mass-track" aria-hidden="true"><i style={{width:`${item.percent}%`,background:["#5b8def","#64b69c","#e58d65","#9b76d0"][index%4]}}/></div></div>)}</div>}<small>Calculated from Lycium’s element atomic-weight data.</small></div>;
}
export function MoleMassUtility({ initialInput = "H2O" }: UtilityComponentProps) {
  const [formula, setFormula] = useState(initialInput || "H2O"), [value, setValue] = useState(() => { try { return String(molarMass(initialInput || "H2O")); } catch { return ""; } }), [mode, setMode] = useState<"mass"|"moles"|"particles">("mass");
  useEffect(() => setFormula(initialInput || "H2O"), [initialInput]);
  let result = "—", calculationError = "",data:ReturnType<typeof moleMass>|null=null; try { if (!value.trim()) throw new Error("Enter an amount."); data=moleMass(formula, Number(value), mode);result = `${data.moles.toPrecision(5)} mol · ${data.mass.toPrecision(5)} g · ${data.particles.toPrecision(5)} particles`; } catch (cause) { calculationError = cause instanceof Error ? cause.message : "Check inputs."; }
  const amount=Number(value),fmt=(number:number)=>number.toPrecision(5),avogadro=6.02214076e23;
  const chain=data&&Number.isFinite(amount)?mode==="mass"?<><span>{fmt(amount)} <i>g</i></span><b>×</b><span className="utility-conversion-factor"><span>1 mol</span><span>{fmt(data.molarMass)} <i className="utility-unit-cancelled">g</i></span></span><b>=</b><strong>{fmt(data.moles)} mol</strong><b>→</b><span>{fmt(data.moles)} mol × {avogadro.toExponential(5)} particles/mol = {fmt(data.particles)} particles</span></>:mode==="moles"?<><span>{fmt(amount)} mol</span><b>×</b><span className="utility-conversion-factor"><span>{fmt(data.molarMass)} g</span><span>1 <i className="utility-unit-cancelled">mol</i></span></span><b>=</b><strong>{fmt(data.mass)} g</strong><b>and</b><span>{fmt(amount)} mol × {avogadro.toExponential(5)} particles/mol = {fmt(data.particles)} particles</span></>:<><span>{fmt(amount)} <i>particles</i></span><b>×</b><span className="utility-conversion-factor"><span>1 mol</span><span>{avogadro.toExponential(5)} <i className="utility-unit-cancelled">particles</i></span></span><b>=</b><strong>{fmt(data.moles)} mol</strong><b>×</b><span className="utility-conversion-factor"><span>{fmt(data.molarMass)} g</span><span>1 mol</span></span><b>=</b><strong>{fmt(data.mass)} g</strong></>:null;
  return <div className="utility-chemistry"><Field label="Formula" value={formula} onChange={setFormula} text/><label className="utility-chem-field"><span>Convert from</span><select value={mode} onChange={event => setMode(event.target.value as typeof mode)}><option value="mass">Mass (g)</option><option value="moles">Amount (mol)</option><option value="particles">Particles</option></select></label><Field label="Amount" value={value} onChange={setValue}/><Result copy={result === "—" ? undefined : result}>{result}</Result>{calculationError && <p role="alert">{calculationError}</p>}{chain&&<div className="utility-dimensional-chain" aria-label={`Dimensional analysis conversion for ${formula}: ${result}`}><strong>Conversion steps</strong><div>{chain}</div></div>}<small>Uses molar mass from the shared chemistry data and Avogadro’s constant 6.02214076 × 10²³ mol⁻¹.</small></div>;
}
export function MolarityUtility() {
  const [mode,setMode]=useState<"moles"|"mass">("moles"),[moles, setMoles] = useState("0.5"),[formula,setFormula]=useState("NaCl"),[mass,setMass]=useState("29.22"), [liters, setLiters] = useState("1"), [volumeUnit, setVolumeUnit] = useState<LabVolumeUnit>("L");
  let result = "—", calculationError = "",detail=""; try { if (!(mode==="moles" ? moles : mass).trim() || !liters.trim()) throw new Error("Enter the solute amount and solution volume."); if(mode==="moles")result = `${calculateMolarity(Number(moles), Number(liters), volumeUnit).toPrecision(5)} mol/L`;else{const value=calculateMassMolarity(formula,Number(mass),Number(liters),volumeUnit);result=`${value.molarity.toPrecision(5)} mol/L`;detail=`${Number(value.mass.toFixed(3))} g/mol · ${value.moles.toPrecision(5)} mol solute`;}} catch (cause) { calculationError = cause instanceof Error ? cause.message : "Check inputs."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Calculate from</span><select value={mode} onChange={event=>setMode(event.target.value as typeof mode)}><option value="moles">Amount in moles</option><option value="mass">Mass and chemical formula</option></select></label>{mode==="moles"?<Field label="Solute amount" unit="mol" value={moles} onChange={setMoles}/>:<><Field label="Chemical formula" value={formula} onChange={setFormula} text/><Field label="Solute mass" unit="g" value={mass} onChange={setMass}/></>}<div className="utility-unit-field"><Field label="Solution volume" unit={volumeUnit} value={liters} onChange={setLiters}/><label className="utility-chem-field"><span>Unit</span><select aria-label="Volume units" value={volumeUnit} onChange={event => setVolumeUnit(event.target.value as LabVolumeUnit)}><option value="L">L</option><option value="mL">mL</option></select></label></div><Result copy={result === "—" ? undefined : result}>{result}</Result>{detail&&<p className="utility-finance-detail">{detail}</p>}{calculationError && <p role="alert">{calculationError}</p>}<small>Molarity = moles of solute ÷ final solution volume. Mass mode derives moles from the shared chemical formula molar-mass data.</small></div>;
}
export function DilutionUtility() {
  const [fields, setFields] = useState(["1", "", "0.1", "1"]);
  const [units, setUnits] = useState<[LabVolumeUnit, LabVolumeUnit]>(["L", "L"]);
  let result = "—", error = "", answerUnit = "", volumes: ReturnType<typeof solveDilutionWithUnits>["volumes"] = null;
  try {
    const unknown = fields.findIndex(value => !value.trim());
    const known = fields.map(value => !value.trim() ? null : Number(value)) as [number|null,number|null,number|null,number|null];
    const answer = solveDilutionWithUnits(known,units);
    result = `${["C₁","V₁","C₂","V₂"][unknown]} = ${answer.value.toPrecision(5)}`;
    answerUnit = answer.unit; volumes = answer.volumes;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check inputs."; }
  return <div className="utility-chemistry">
    <div className="utility-chem-grid">{fields.map((value, index) => {
      const label = ["Initial concentration","Initial volume","Final concentration","Final volume"][index]!;
      const unitIndex = index === 1 ? 0 : 1;
      const field = <Field label={label} unit={index % 2 ? units[unitIndex] : "mol/L"} value={value} onChange={next => setFields(old => old.map((item, i) => i === index ? next : item))} placeholder="Unknown"/>;
      return index % 2 ? <div className="utility-unit-field" key={index}>{field}<label className="utility-chem-field"><span>Unit</span><select aria-label={unitIndex === 0 ? "Stock-volume unit" : "Prepared-volume unit"} value={units[unitIndex]} onChange={event => { const next = event.target.value as LabVolumeUnit; setUnits(old => unitIndex === 0 ? [next,old[1]] : [old[0],next]); }}><option value="L">L</option><option value="mL">mL</option></select></label></div> : <div key={index}>{field}</div>;
    })}</div>
    <Result copy={error ? undefined : `${result} ${answerUnit}`}>{result}</Result>{!error && <small>Result unit: {answerUnit}</small>}{error && <p role="alert">{error}</p>}
    {volumes&&<div className="utility-dilution-visual" aria-label={`Initial solution ${volumes.initial} ${volumes.unit}, added solvent ${volumes.solvent} ${volumes.unit}, final solution ${volumes.final} ${volumes.unit}`}>
      <div><span>Initial solution</span><strong>{Number(volumes.initial.toPrecision(7))} {volumes.unit}</strong><i style={{width:`${volumes.initial/volumes.final*100}%`}}/></div>
      <div><span>Added solvent</span><strong>{Number(volumes.solvent.toPrecision(7))} {volumes.unit}</strong><i style={{width:`${volumes.solvent/volumes.final*100}%`}}/></div>
      <div><span>Final solution</span><strong>{Number(volumes.final.toPrecision(7))} {volumes.unit}</strong><i style={{width:"100%"}}/></div>
    </div>}
    <small>Uses C₁V₁ = C₂V₂; leave exactly one field blank. The volume diagram uses the final-volume unit when the result gives a nonnegative added-solvent volume.</small>
  </div>;
}
export function EquationBalancerUtility() {
  const [equation, setEquation] = useState("H2 + O2 -> H2O");
  const result = useMemo(() => balanceEquation(equation), [equation]);
  const balanced = Array.isArray(result) ? result : null;
  let display = balanced ? "" : (result as {error:string}).error;
  let atomRows:ReturnType<typeof reactionAtomCountComparison>=[];
  if (balanced) {
    try {
      atomRows=reactionAtomCountComparison(equation,balanced);
      display = formatBalancedEquation(equation, balanced, true);
    } catch { display = "Enter a valid equation."; }
  }
  return <div className="utility-chemistry"><Field label="Unbalanced equation" value={equation} onChange={setEquation} placeholder="H2 + O2 -> H2O" text/><Result copy={balanced && atomRows.length ? formatBalancedEquation(equation, balanced, false) : undefined}>{display}</Result>{atomRows.length>0&&<div className="utility-atom-conservation" aria-label="Atom conservation before and after balancing"><strong>Atom conservation</strong><div className="utility-atom-conservation-grid"><span>Element / charge</span><span>Entered (R / P)</span><span>Balanced (R / P)</span>{atomRows.map(row=><Fragment key={row.element}><strong>{row.element}</strong><span className={row.enteredReactants===row.enteredProducts?"is-balanced":"is-unbalanced"}>{row.enteredReactants} / {row.enteredProducts}</span><span className={row.balancedReactants===row.balancedProducts?"is-balanced":"is-unbalanced"}>{row.balancedReactants} / {row.balancedProducts}</span></Fragment>)}</div><small>R = reactants · P = products. Balanced counts use the solver’s lowest whole-number coefficients. Ionic charge is shown in elementary-charge units when present.</small></div>}<small>Balances atoms and ionic charge using the existing Reaction Studio solver.</small></div>;
}
