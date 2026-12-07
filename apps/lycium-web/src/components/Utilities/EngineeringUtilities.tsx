"use client";

import { useState } from "react";
import { calculateResistance, decodeResistorBands, solveElectricalPower, solveOhmsLaw, solveVoltageDivider } from "./engineeringUtilityModel";
import type { DividerVariable, OhmVariable, PowerVariable, ResistorBandCount, ResistorColor } from "./engineeringUtilityModel";

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <label className="utility-chem-field"><span>{label}</span><input inputMode="decimal" value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Result({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function parseInputs<T extends string>(values: Record<T, string>) { return Object.fromEntries((Object.keys(values) as T[]).map(key => [key, values[key].trim() === "" ? null : Number(values[key])])) as Record<T, number | null>; }
function format(value: number, unit: string) { return `${Number(value.toPrecision(7))} ${unit}`; }

const ohmLabels: Record<OhmVariable, string> = { voltage: "Voltage (V)", current: "Current (A)", resistance: "Resistance (Ω)" };
export function OhmsLawUtility() {
  const [unknown, setUnknown] = useState<OhmVariable>("voltage"), [values, setValues] = useState<Record<OhmVariable, string>>({ voltage: "", current: "2", resistance: "6" });
  let result = "—", error = "";
  try { result = format(solveOhmsLaw(unknown, parseInputs(values)), { voltage: "V", current: "A", resistance: "Ω" }[unknown]); } catch (cause) { error = cause instanceof Error ? cause.message : "Check voltage, current, and resistance."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as OhmVariable; setUnknown(next); setValues(old => ({ ...old, [next]: "" })); }}><option value="voltage">Voltage</option><option value="current">Current</option><option value="resistance">Resistance</option></select></label><div className="utility-chem-grid">{(Object.keys(ohmLabels) as OhmVariable[]).map(key => <Field key={key} label={ohmLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Uses V = IR. Leave the selected value blank and enter the other two; this calculator uses positive magnitudes.</small></div>;
}

const colorChoices: ResistorColor[] = ["black", "brown", "red", "orange", "yellow", "green", "blue", "violet", "gray", "white", "gold", "silver"];
const colorLabels: Record<ResistorColor, string> = { black: "Black", brown: "Brown", red: "Red", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue", violet: "Violet", gray: "Gray", white: "White", gold: "Gold", silver: "Silver" };
export function ResistorColorCodeUtility() {
  const [bandCount, setBandCount] = useState<ResistorBandCount>(4), [colors, setColors] = useState<ResistorColor[]>(["brown", "black", "red", "gold", "brown", "brown"]);
  let result = "—", error = "";
  try { const decoded = decodeResistorBands(colors.slice(0, bandCount)); const value = decoded.resistanceOhms >= 1e6 ? `${Number((decoded.resistanceOhms / 1e6).toPrecision(5))} MΩ` : decoded.resistanceOhms >= 1e3 ? `${Number((decoded.resistanceOhms / 1e3).toPrecision(5))} kΩ` : `${Number(decoded.resistanceOhms.toPrecision(5))} Ω`; result = `${value} ±${decoded.tolerancePercent}%${decoded.temperatureCoefficientPpmPerC === undefined ? "" : ` · ${decoded.temperatureCoefficientPpmPerC} ppm/°C`}`; }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check the band colors."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Resistor bands</span><select value={bandCount} onChange={event => setBandCount(Number(event.target.value) as ResistorBandCount)}><option value={4}>4 bands</option><option value={5}>5 bands</option><option value={6}>6 bands</option></select></label><div className="utility-resistor-bands">{colors.slice(0, bandCount).map((color, index) => <label className="utility-chem-field" key={index}><span>Band {index + 1}</span><select aria-label={`Band ${index + 1} color`} value={color} onChange={event => setColors(old => old.map((item, i) => i === index ? event.target.value as ResistorColor : item))}>{colorChoices.map(item => <option key={item} value={item}>{colorLabels[item]}</option>)}</select></label>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Four-band: 2 digits, multiplier, tolerance. Five/six-band: 3 digits, multiplier, tolerance; the sixth band is temperature coefficient. Standard IEC color conventions.</small></div>;
}

export function ResistanceUtility() {
  const [mode, setMode] = useState<"series" | "parallel">("series"), [input, setInput] = useState("10, 20");
  let result = "—", error = "";
  try { result = format(calculateResistance(input.split(",").map(value => value.trim() === "" ? Number.NaN : Number(value)), mode), "Ω"); } catch (cause) { error = cause instanceof Error ? cause.message : "Check resistance values."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Configuration</span><select value={mode} onChange={event => setMode(event.target.value as typeof mode)}><option value="series">Series</option><option value="parallel">Parallel</option></select></label><Field label="Resistances (Ω), comma-separated" value={input} onChange={setInput}/><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>For ideal resistors: series values add; parallel values combine by reciprocal sum. Supports up to 100 positive values.</small></div>;
}

const dividerLabels: Record<DividerVariable, string> = { inputVoltage: "Input voltage (V)", r1: "Upper resistor R₁ (Ω)", r2: "Lower resistor R₂ (Ω)", outputVoltage: "Output voltage (V)" };
export function VoltageDividerUtility() {
  const [unknown, setUnknown] = useState<DividerVariable>("outputVoltage"), [values, setValues] = useState<Record<DividerVariable, string>>({ inputVoltage: "12", r1: "1000", r2: "2000", outputVoltage: "" });
  let result = "—", error = "";
  try { result = format(solveVoltageDivider(unknown, parseInputs(values)), { inputVoltage: "V", r1: "Ω", r2: "Ω", outputVoltage: "V" }[unknown]); } catch (cause) { error = cause instanceof Error ? cause.message : "Check divider values."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as DividerVariable; setUnknown(next); setValues(old => ({ ...old, [next]: "" })); }}><option value="inputVoltage">Input voltage</option><option value="r1">Upper resistor R₁</option><option value="r2">Lower resistor R₂</option><option value="outputVoltage">Output voltage</option></select></label><div className="utility-chem-grid">{(Object.keys(dividerLabels) as DividerVariable[]).map(key => <Field key={key} label={dividerLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Vout = Vin × R₂/(R₁ + R₂), with R₁ above the output and R₂ to ground. Assumes an ideal source and no load on the output.</small></div>;
}

const powerLabels: Record<PowerVariable, string> = { power: "Power (W)", voltage: "Voltage (V)", current: "Current (A)", resistance: "Resistance (Ω)" };
export function ElectricalPowerUtility() {
  const [unknown, setUnknown] = useState<PowerVariable>("power"), [values, setValues] = useState<Record<PowerVariable, string>>({ power: "", voltage: "12", current: "2", resistance: "" });
  let result = "—", error = "";
  try { result = format(solveElectricalPower(unknown, parseInputs(values)), { power: "W", voltage: "V", current: "A", resistance: "Ω" }[unknown]); } catch (cause) { error = cause instanceof Error ? cause.message : "Check electrical values."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as PowerVariable; setUnknown(next); setValues(old => ({ ...old, [next]: "" })); }}><option value="power">Power</option><option value="voltage">Voltage</option><option value="current">Current</option><option value="resistance">Resistance</option></select></label><div className="utility-chem-grid">{(Object.keys(powerLabels) as PowerVariable[]).map(key => <Field key={key} label={powerLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Uses P = VI and Ohm’s law. Enter any two or more consistent positive values; the selected value is calculated.</small></div>;
}
