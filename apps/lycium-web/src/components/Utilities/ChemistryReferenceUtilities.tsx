"use client";

import { useState } from "react";
import type { UtilityComponentProps } from "./utilityRegistry";
import {
  calculateEmpiricalFormulaSteps,
  solveGasLawWithUnits,
  solveHalfLife,
  solvePHProfile,
  type EmpiricalFormulaBreakdown,
  type GasUnits,
  type GasVariable,
  type PHProfile,
  type PHVariable,
  type PressureUnit,
  type TemperatureUnit,
  type VolumeUnit,
} from "./chemistryReferenceUtilityModel";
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
  let formula = "—", error = "", breakdown: EmpiricalFormulaBreakdown | null = null;
  try {
    breakdown = calculateEmpiricalFormulaSteps(symbols, input.split(",").map(Number), basis);
    formula = breakdown.formula;
  }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check elements and composition."; }
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Composition type</span><select value={basis} onChange={event => setBasis(event.target.value as typeof basis)}><option value="percent">Mass percentages</option><option value="mass">Sample masses (g)</option></select></label>
    <Field label="Element symbols (same order)" value={symbols} onChange={setSymbols}/>
    <Field label={basis === "percent" ? "Mass percentages" : "Element masses (g)"} value={input} onChange={setInput}/>
    <Result>{formula}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {breakdown && <div className="utility-chem-table-wrap" aria-label="Empirical formula calculation steps">
      <table>
        <caption>Mass-to-moles, mole-ratio, and whole-number steps{breakdown.multiplier > 1 ? ` (×${breakdown.multiplier} multiplier)` : ""}</caption>
        <thead>
          <tr><th>Element</th><th>{basis === "percent" ? "Mass (%)" : "Mass (g)"}</th><th>Molar mass</th><th>Moles</th><th>Mole ratio</th><th>Whole count</th></tr>
        </thead>
        <tbody>
          {breakdown.rows.map(row => <tr key={row.symbol}>
            <td><strong>{row.symbol}</strong></td>
            <td>{row.inputValue.toPrecision(4)}</td>
            <td>{row.atomicWeight.toFixed(3)}</td>
            <td>{row.moles.toPrecision(4)}</td>
            <td>{row.moleRatio.toPrecision(4)}</td>
            <td><strong>{row.wholeCount}</strong></td>
          </tr>)}
        </tbody>
      </table>
    </div>}
    <small>Enter matching comma-separated elements and values. Percentage entries need not sum exactly to 100. Ratios are approximated only when a small integer multiplier fits; otherwise the ratio is reported as unresolved.</small>
  </div>;
}

const PRESSURE_UNITS: { value: PressureUnit; label: string }[] = [
  { value: "kPa", label: "kPa" }, { value: "atm", label: "atm" }, { value: "bar", label: "bar" },
  { value: "Pa", label: "Pa" }, { value: "mmHg", label: "mmHg" }, { value: "psi", label: "psi" },
];
const VOLUME_UNITS: { value: VolumeUnit; label: string }[] = [
  { value: "L", label: "L" }, { value: "mL", label: "mL" }, { value: "m3", label: "m³" },
];
const TEMPERATURE_UNITS: { value: TemperatureUnit; label: string }[] = [
  { value: "K", label: "K" }, { value: "C", label: "°C" }, { value: "F", label: "°F" },
];
const gasNames: Record<GasVariable, string> = { pressure: "Pressure", volume: "Volume", moles: "Amount", temperature: "Temperature" };
function gasUnitLabel(key: GasVariable, units: GasUnits) {
  if (key === "moles") return "mol";
  if (key === "temperature") return units.temperature === "K" ? "K" : `°${units.temperature}`;
  if (key === "volume") return units.volume === "m3" ? "m³" : units.volume;
  return units.pressure;
}

export function IdealGasUtility() {
  const [unknown, setUnknown] = useState<GasVariable>("pressure");
  const [values, setValues] = useState<Record<GasVariable, string>>({ pressure: "", volume: "24.6", moles: "1", temperature: "298.15" });
  const [units, setUnits] = useState<GasUnits>({ pressure: "kPa", volume: "L", temperature: "K" });
  let result = "—", error = "", consistentNote = "";
  try {
    const known = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === "" ? null : Number(value)])) as Record<GasVariable, number | null>;
    const solved = solveGasLawWithUnits(unknown, known, units);
    result = `${format(solved.value)} ${gasUnitLabel(unknown, units)}`;
    if (units.pressure !== "kPa" || units.volume !== "L" || units.temperature !== "K") {
      const siUnit = unknown === "pressure" ? "kPa" : unknown === "volume" ? "L" : unknown === "moles" ? "mol" : "K";
      consistentNote = `Consistent SI calculation: ${format(solved.consistentValue)} ${siUnit} (${format(solved.consistent.pressure ?? solved.consistentValue)} kPa, ${format(solved.consistent.volume ?? solved.consistentValue)} L, ${format(solved.consistent.temperature ?? solved.consistentValue)} K).`;
    }
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the gas values."; }
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as GasVariable; setUnknown(next); setValues(old => ({ ...old, [unknown]: "", [next]: "" })); }}><option value="pressure">Pressure</option><option value="volume">Volume</option><option value="moles">Amount</option><option value="temperature">Temperature</option></select></label>
    <div className="utility-chem-grid">
      {(Object.keys(gasNames) as GasVariable[]).map(key => {
        const unitText = gasUnitLabel(key, units);
        const field = <Field label={`${gasNames[key]} (${unitText})`} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>;
        if (key === "moles") return <div key={key}>{field}</div>;
        const options = key === "pressure" ? PRESSURE_UNITS : key === "volume" ? VOLUME_UNITS : TEMPERATURE_UNITS;
        return <div key={key} className="utility-unit-field">
          {field}
          <label className="utility-chem-field">
            <span>Unit</span>
            <select aria-label={`${gasNames[key]} unit`} value={units[key]} onChange={event => setUnits(old => ({ ...old, [key]: event.target.value }))}>
              {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>;
      })}
    </div>
    <Result>{result}</Result>
    {consistentNote && <p className="utility-finance-detail">{consistentNote}</p>}
    <ErrorMessage>{error}</ErrorMessage>
    <small>Uses PV = nRT with R = 8.314462618 kPa·L·mol⁻¹·K⁻¹. Inputs convert automatically from selected units to kPa, L, mol, and K before solving.</small>
  </div>;
}

const phLabels: Record<PHVariable, string> = { ph: "pH", poh: "pOH", hydrogen: "[H⁺] (mol/L)", hydroxide: "[OH⁻] (mol/L)" };
export function PHUtility() {
  const [unknown, setUnknown] = useState<PHVariable>("ph"), [values, setValues] = useState<Record<PHVariable, string>>({ ph: "", poh: "4", hydrogen: "", hydroxide: "" });
  let result = "—", error = "", profile: PHProfile | null = null;
  const parsePhValue = (value: string) => {
    const normalized = value.trim().replace(/×/g, "x").replace(/\s+/g, "").replace(/x10\^?/i, "e");
    return Number(normalized);
  };
  try {
    const known = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === "" ? null : parsePhValue(value)])) as Record<PHVariable, number | null>;
    profile = solvePHProfile(unknown, known);
    result = `${phLabels[unknown]} = ${format(profile.result)}`;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check pH values."; }
  const clampedPh = profile ? Math.min(14, Math.max(0, profile.ph)) : 7;
  const markerLeft = `${(clampedPh / 14) * 100}%`;
  const outsideStandardRange = profile ? profile.ph < 0 || profile.ph > 14 : false;
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as PHVariable; setUnknown(next); setValues(old => ({ ...old, [unknown]: "", [next]: "" })); }}><option value="ph">pH</option><option value="poh">pOH</option><option value="hydrogen">Hydrogen concentration</option><option value="hydroxide">Hydroxide concentration</option></select></label>
    <div className="utility-chem-grid">{(Object.keys(phLabels) as PHVariable[]).map(key => <Field key={key} label={phLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {profile && <div className="utility-ph-scale" role="region" aria-label={`pH scale indicator at pH ${format(profile.ph)}, ${profile.classification}`}>
      <div className="utility-ph-scale-header">
        <strong>{profile.classification}</strong>
        <span>pH {format(profile.ph)} · pOH {format(profile.poh)}</span>
      </div>
      <div className="utility-ph-scale-track">
        <span className="utility-ph-scale-marker" style={{ left: markerLeft }} title={`pH ${format(profile.ph)}`}/>
      </div>
      <div className="utility-ph-scale-ticks" aria-hidden="true">
        <span>0 Acidic</span><span>7 Neutral</span><span>14 Basic</span>
      </div>
      {outsideStandardRange && <small>Calculated pH ({format(profile.ph)}) lies outside the 0–14 dilute benchmark; marker is clamped to the scale edge.</small>}
      <small className="utility-ph-assumption">Assumes 25 °C (298.15 K), Kw = 1.0 × 10⁻¹⁴, so neutral pH = 7.00 and pH + pOH = 14. Kw rises with temperature, shifting neutral pH below 7 above 25 °C and above 7 below 25 °C.</small>
    </div>}
    <small>Strong-acid/base concentration relationships in dilute aqueous solution; ionic activities and weak-acid equilibria are not modeled.</small>
  </div>;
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
  const remainingRows = n0 !== null && n0 > 0 && half !== null && half > 0 ? Array.from({ length: 6 }, (_, index) => ({ halfLives: index, remaining: n0 * 0.5 ** index })) : [];
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as HalfLifeVariable; setUnknown(next); setValues(old => ({ ...old, [unknown]: "", [next]: "" })); }}><option value="initial">Initial quantity</option><option value="remaining">Remaining quantity</option><option value="time">Elapsed time</option><option value="halfLife">Half-life</option></select></label><div className="utility-chem-grid">{(Object.keys(halfLifeLabels) as HalfLifeVariable[]).map(key => <Field key={key} label={halfLifeLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage>{!error&&decay.length>1&&<UtilityLineChart title="Exponential decay" xLabel="Elapsed time (half-lives)" yLabel="Remaining quantity" series={[{label:"Quantity",values:decay,color:"#9b76d0"}]} point={decayPoint}/>}{remainingRows.length>0&&<div className="utility-data-results" aria-label="Remaining quantity after whole half-lives">{remainingRows.map(row => <div key={row.halfLives}><span>{row.halfLives} half-life{row.halfLives === 1 ? "" : "s"}</span><strong>{format(row.remaining)}</strong></div>)}</div>}<small>Uses exponential decay N = N₀(½)^(t/t½). Quantity units must match; time and half-life use the same time unit.</small></div>;
}

const CONSTANT_CATEGORIES = [
  { id: "universal", label: "Universal physical", symbols: ["c", "h"] },
  { id: "electromagnetic", label: "Electromagnetic", symbols: ["e"] },
  { id: "statistical", label: "Statistical and thermodynamic", symbols: ["Nₐ", "kB", "R"] },
  { id: "mechanical", label: "Mechanics and gravity", symbols: ["g₀"] },
];
export function PhysicalConstantsUtility(_props: UtilityComponentProps) {
  const [query, setQuery] = useState(""), [category, setCategory] = useState("all"), [copied, setCopied] = useState("");
  const constants = [
    { name: "Speed of light in vacuum", symbol: "c", value: "299,792,458", unit: "m·s⁻¹", status: "exact", category: "universal", plain: "c = 299792458 m/s" },
    { name: "Planck constant", symbol: "h", value: "6.62607015 × 10⁻³⁴", unit: "J·s", status: "exact", category: "universal", plain: "h = 6.62607015e-34 J s" },
    { name: "Elementary charge", symbol: "e", value: "1.602176634 × 10⁻¹⁹", unit: "C", status: "exact", category: "electromagnetic", plain: "e = 1.602176634e-19 C" },
    { name: "Avogadro constant", symbol: "Nₐ", value: "6.02214076 × 10²³", unit: "mol⁻¹", status: "exact", category: "statistical", plain: "Na = 6.02214076e23 /mol" },
    { name: "Boltzmann constant", symbol: "kB", value: "1.380649 × 10⁻²³", unit: "J·K⁻¹", status: "exact", category: "statistical", plain: "kB = 1.380649e-23 J/K" },
    { name: "Molar gas constant", symbol: "R", value: "8.31446261815324", unit: "J·mol⁻¹·K⁻¹", status: "from exact SI constants", category: "statistical", plain: "R = 8.31446261815324 J/(mol K)" },
    { name: "Standard gravity", symbol: "g₀", value: "9.80665", unit: "m·s⁻²", status: "conventional value", category: "mechanical", plain: "g0 = 9.80665 m/s^2" },
  ];
  const visible = constants.filter(row => (category === "all" || row.category === category) && `${row.name} ${row.symbol} ${row.value} ${row.unit} ${row.status}`.toLowerCase().includes(query.trim().toLowerCase()));
  const copy = (symbol: string, plain: string) => void navigator.clipboard.writeText(plain).then(() => setCopied(symbol)).catch(() => setCopied(""));
  return <div className="utility-chemistry">
    <Field label="Search constants" value={query} onChange={setQuery}/>
    <label className="utility-chem-field"><span>Category</span><select value={category} onChange={event => setCategory(event.target.value)}><option value="all">All categories</option>{CONSTANT_CATEGORIES.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
    <div className="utility-constants-list" role="list">{visible.map(row => <article className="utility-constant" key={row.symbol} role="listitem"><div><strong>{row.name}</strong><span>{row.symbol} = {row.value} {row.unit}</span></div><small>{row.status}</small><button type="button" className="utility-chem-action" onClick={() => copy(row.symbol, row.plain)} aria-label={`Copy ${row.name} in plain notation`}>{copied === row.symbol ? "Copied" : `Copy ${row.symbol} in plain notation`}</button></article>)}</div>
    <small>Exact values follow the SI defining constants. R is calculated from exact kB and Nₐ. Standard gravity is conventional. Source: BIPM, The International System of Units (SI Brochure), 9th edition.</small>
  </div>;
}
