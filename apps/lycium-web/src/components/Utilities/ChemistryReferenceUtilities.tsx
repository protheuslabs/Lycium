"use client";

import { useState } from "react";
import type { UtilityComponentProps } from "./utilityRegistry";
import { calculateEmpiricalFormula, solveGasLaw, solveHalfLife, solvePH } from "./chemistryReferenceUtilityModel";
import { UtilityLineChart } from "./UtilityLineChart";

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="utility-chem-field"><span>{label}</span><input inputMode="decimal" value={value} onChange={event => onChange(event.target.value)}/></label>;
}
function Result({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function format(value: number) { return Number.isFinite(value) ? String(Number(value.toPrecision(7))) : "Outside numeric range"; }

export function EmpiricalFormulaUtility() {
  const [input, setInput] = useState("40.00, 6.72, 53.28");
  const [basis, setBasis] = useState<"percent" | "mass">("percent");
  const [symbols, setSymbols] = useState("C, H, O");
  let formula = "—", error = "";
  try { formula = calculateEmpiricalFormula(symbols, input.split(",").map(Number), basis); }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check elements and composition."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Composition type</span><select value={basis} onChange={event => setBasis(event.target.value as typeof basis)}><option value="percent">Mass percentages</option><option value="mass">Sample masses (g)</option></select></label><Field label="Element symbols (same order)" value={symbols} onChange={setSymbols}/><Field label={basis === "percent" ? "Mass percentages" : "Element masses (g)"} value={input} onChange={setInput}/><Result>{formula}</Result><ErrorMessage>{error}</ErrorMessage><small>Enter matching comma-separated elements and values. Percentage entries need not sum exactly to 100. Ratios are approximated only when a small integer multiplier fits; otherwise the ratio is reported as unresolved.</small></div>;
}

type GasVariable = "pressure" | "volume" | "moles" | "temperature";
const gasLabels: Record<GasVariable, string> = { pressure: "Pressure (kPa)", volume: "Volume (L)", moles: "Amount (mol)", temperature: "Temperature (K)" };
export function IdealGasUtility() {
  const [unknown, setUnknown] = useState<GasVariable>("pressure"), [values, setValues] = useState<Record<GasVariable, string>>({ pressure: "", volume: "24.6", moles: "1", temperature: "298.15" });
  let result = "—", error = "";
  try { const known = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === "" ? null : Number(value)])) as Record<GasVariable, number | null>; result = `${format(solveGasLaw(unknown, known))} ${unknown === "pressure" ? "kPa" : unknown === "volume" ? "L" : unknown === "moles" ? "mol" : "K"}`; }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check the gas values."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as GasVariable; setUnknown(next); setValues(old => ({ ...old, [unknown]: "", [next]: "" })); }}><option value="pressure">Pressure</option><option value="volume">Volume</option><option value="moles">Amount</option><option value="temperature">Temperature</option></select></label><div className="utility-chem-grid">{(Object.keys(gasLabels) as GasVariable[]).map(key => <Field key={key} label={gasLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Uses PV = nRT with R = 8.314462618 kPa·L·mol⁻¹·K⁻¹. Enter exactly three known values; temperature must be absolute (kelvin).</small></div>;
}

type PHVariable = "ph" | "poh" | "hydrogen" | "hydroxide";
const phLabels: Record<PHVariable, string> = { ph: "pH", poh: "pOH", hydrogen: "[H⁺] (mol/L)", hydroxide: "[OH⁻] (mol/L)" };
export function PHUtility() {
  const [unknown, setUnknown] = useState<PHVariable>("ph"), [values, setValues] = useState<Record<PHVariable, string>>({ ph: "", poh: "4", hydrogen: "", hydroxide: "" });
  let result = "—", error = "";
  try { const known = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === "" ? null : Number(value)])) as Record<PHVariable, number | null>; result = `${phLabels[unknown]} = ${format(solvePH(unknown, known))}`; }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check pH values."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as PHVariable; setUnknown(next); setValues(old => ({ ...old, [unknown]: "", [next]: "" })); }}><option value="ph">pH</option><option value="poh">pOH</option><option value="hydrogen">Hydrogen concentration</option><option value="hydroxide">Hydroxide concentration</option></select></label><div className="utility-chem-grid">{(Object.keys(phLabels) as PHVariable[]).map(key => <Field key={key} label={phLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Assumes dilute aqueous solution at 25 °C, where pH + pOH = 14 and Kw = 1.0 × 10⁻¹⁴. Strong-acid/base concentration relationships only; activities and weak-acid equilibria are not modeled.</small></div>;
}

type HalfLifeVariable = "initial" | "remaining" | "time" | "halfLife";
const halfLifeLabels: Record<HalfLifeVariable, string> = { initial: "Initial quantity", remaining: "Remaining quantity", time: "Elapsed time", halfLife: "Half-life" };
export function HalfLifeUtility() {
  const [unknown, setUnknown] = useState<HalfLifeVariable>("remaining"), [values, setValues] = useState<Record<HalfLifeVariable, string>>({ initial: "100", remaining: "", time: "10", halfLife: "5" });
  let result = "—", error = "";
  let knownValues: Record<HalfLifeVariable, number | null> = { initial: null, remaining: null, time: null, halfLife: null };
  try { knownValues = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === "" ? null : Number(value)])) as Record<HalfLifeVariable, number | null>; result = `${format(solveHalfLife(unknown, knownValues))}${unknown === "time" || unknown === "halfLife" ? " time units" : ""}`; }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check the quantities."; }
  const n0 = knownValues.initial, half = knownValues.halfLife;
  const decay = n0 !== null && n0 >= 0 && half !== null && half > 0 ? Array.from({length:13},(_,i)=>n0*Math.pow(.5,i/4)) : [];
  const solvedRemaining = !error && unknown === "remaining" && n0 !== null && knownValues.time !== null && half !== null && half > 0 ? solveHalfLife("remaining", knownValues) : null;
  const decayPoint = solvedRemaining !== null && n0! > 0 ? { xFraction: knownValues.time! / (3 * half!), yFraction: solvedRemaining / n0!, label: `At ${format(knownValues.time!)}: ${format(solvedRemaining)}` } : undefined;
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as HalfLifeVariable; setUnknown(next); setValues(old => ({ ...old, [unknown]: "", [next]: "" })); }}><option value="initial">Initial quantity</option><option value="remaining">Remaining quantity</option><option value="time">Elapsed time</option><option value="halfLife">Half-life</option></select></label><div className="utility-chem-grid">{(Object.keys(halfLifeLabels) as HalfLifeVariable[]).map(key => <Field key={key} label={halfLifeLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage>{!error&&decay.length>1&&<UtilityLineChart title="Exponential decay" xLabel="Elapsed time (half-lives)" yLabel="Remaining quantity" series={[{label:"Quantity",values:decay,color:"#9b76d0"}]} point={decayPoint}/>}<small>Uses exponential decay N = N₀(½)^(t/t½). Quantity units must match; time and half-life use the same time unit.</small></div>;
}

export function PhysicalConstantsUtility(_props: UtilityComponentProps) {
  const [query, setQuery] = useState("");
  const constants = [
    ["Speed of light in vacuum", "c", "299,792,458", "m·s⁻¹", "exact"],
    ["Planck constant", "h", "6.62607015 × 10⁻³⁴", "J·s", "exact"],
    ["Elementary charge", "e", "1.602176634 × 10⁻¹⁹", "C", "exact"],
    ["Avogadro constant", "Nₐ", "6.02214076 × 10²³", "mol⁻¹", "exact"],
    ["Boltzmann constant", "kB", "1.380649 × 10⁻²³", "J·K⁻¹", "exact"],
    ["Molar gas constant", "R", "8.31446261815324", "J·mol⁻¹·K⁻¹", "from exact SI constants"],
    ["Standard gravity", "g₀", "9.80665", "m·s⁻²", "conventional value"],
  ];
  const visible = constants.filter(row => row.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="utility-chemistry"><Field label="Search constants" value={query} onChange={setQuery}/><div className="utility-constants-list" role="list">{visible.map(([name, symbol, value, unit, status]) => <article className="utility-constant" key={symbol} role="listitem"><div><strong>{name}</strong><span>{symbol} = {value} {unit}</span></div><small>{status}</small></article>)}</div><small>Exact values follow the SI defining constants. R is calculated from exact kB and Nₐ. Standard gravity is conventional. Source: BIPM, The International System of Units (SI Brochure), 9th edition.</small></div>;
}
