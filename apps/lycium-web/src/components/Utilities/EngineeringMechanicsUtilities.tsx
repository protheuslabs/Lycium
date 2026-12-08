"use client";

import { useState } from "react";
import { calculatePipeReynolds, calculateStressStrain, calculateTorque, convertIntegerBase, solveKinematics } from "./EngineeringAdvancedUtilityModel";
import type { KinematicsEquation, KinematicsUnknown } from "./EngineeringAdvancedUtilityModel";

function Field({ label, value, onChange, inputMode = "decimal" }: { label: string; value: string; onChange: (value: string) => void; inputMode?: "decimal" | "text" }) { return <label className="utility-chem-field"><span>{label}</span><input inputMode={inputMode} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Result({ children }: { children: React.ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function numericValues<T extends string>(values: Record<T, string>) { return Object.fromEntries((Object.entries(values) as [T, string][]).map(([key, value]) => [key, value.trim() === "" ? null : Number(value)])) as Record<T, number | null>; }
const kinematicLabels: Record<KinematicsUnknown, string> = { initialVelocity: "Initial velocity u (m/s)", finalVelocity: "Final velocity v (m/s)", acceleration: "Acceleration a (m/s²)", time: "Time t (s)", displacement: "Displacement s (m)" };

export function KinematicsUtility() {
  const [equation, setEquation] = useState<KinematicsEquation>("velocity"), [unknown, setUnknown] = useState<KinematicsUnknown>("finalVelocity"), [values, setValues] = useState<Record<KinematicsUnknown, string>>({ initialVelocity: "0", finalVelocity: "", acceleration: "9.81", time: "2", displacement: "" });
  const keys: KinematicsUnknown[] = equation === "velocity" ? ["initialVelocity", "finalVelocity", "acceleration", "time"] : ["initialVelocity", "acceleration", "time", "displacement"];
  let result = "—", error = "";
  try { const answer = solveKinematics(equation, unknown, numericValues(values)); result = `${Number(answer.toPrecision(7))} ${unknown === "time" ? "s" : unknown === "acceleration" ? "m/s²" : unknown === "displacement" ? "m" : "m/s"}`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the motion values."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Equation</span><select value={equation} onChange={event => { const next = event.target.value as KinematicsEquation; setEquation(next); const nextUnknown = next === "velocity" ? "finalVelocity" : "displacement"; setUnknown(nextUnknown); setValues(old => ({ ...old, [nextUnknown]: "" })); }}><option value="velocity">v = u + at</option><option value="displacement">s = ut + ½at²</option></select></label><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as KinematicsUnknown; setUnknown(next); setValues(old => ({ ...old, [next]: "" })); }}>{keys.map(key => <option key={key} value={key}>{kinematicLabels[key]}</option>)}</select></label><div className="utility-chem-grid">{keys.filter(key => key !== unknown).map(key => <Field key={key} label={kinematicLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Constant acceleration in one dimension; displacement is signed. Time is selected as the earliest nonnegative solution.</small></div>;
}

export function TorqueUtility() {
  const [force, setForce] = useState("10"), [arm, setArm] = useState("0.5"), [angle, setAngle] = useState("90"); let result = "—", error = "";
  try { result = `${Number(calculateTorque(Number(force), Number(arm), Number(angle)).toPrecision(7))} N·m`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check force, arm, and angle."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Force (N)" value={force} onChange={setForce}/><Field label="Lever arm (m)" value={arm} onChange={setArm}/><Field label="Angle between force and arm (°)" value={angle} onChange={setAngle}/></div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Torque magnitude τ = rF sin θ; the angle is measured between the force vector and lever arm.</small></div>;
}

export function StressStrainUtility() {
  const [force, setForce] = useState("1000"), [area, setArea] = useState("0.0001"), [length, setLength] = useState("1"), [extension, setExtension] = useState("0.0005"); let values: ReturnType<typeof calculateStressStrain> | null = null, error = "";
  try { values = calculateStressStrain(Number(force), Number(area), Number(length), Number(extension)); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the material values."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Tensile force (N)" value={force} onChange={setForce}/><Field label="Cross-sectional area (m²)" value={area} onChange={setArea}/><Field label="Original length (m)" value={length} onChange={setLength}/><Field label="Extension (m)" value={extension} onChange={setExtension}/></div><Result>{values ? `Stress ${Number((values.stressPa / 1e6).toPrecision(6))} MPa · Strain ${Number(values.strain.toPrecision(6))} · E ${values.youngsModulusPa === null ? "undefined at zero strain" : `${Number((values.youngsModulusPa / 1e9).toPrecision(6))} GPa`}` : "—"}</Result><ErrorMessage>{error}</ErrorMessage><small>Engineering stress and strain; Young’s modulus is inferred only for nonzero extension. Assumes a uniform specimen and linear elastic response.</small></div>;
}

export function ReynoldsNumberUtility() {
  const [density, setDensity] = useState("1000"), [velocity, setVelocity] = useState("1"), [diameter, setDiameter] = useState("0.01"), [viscosity, setViscosity] = useState("0.001"); let result = "—", error = "";
  try { const answer = calculatePipeReynolds(Number(density), Number(velocity), Number(diameter), Number(viscosity)); result = `${Number(answer.reynoldsNumber.toPrecision(7))} · ${answer.regime}`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the flow values."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Fluid density ρ (kg/m³)" value={density} onChange={setDensity}/><Field label="Mean velocity v (m/s)" value={velocity} onChange={setVelocity}/><Field label="Pipe diameter D (m)" value={diameter} onChange={setDiameter}/><Field label="Dynamic viscosity μ (Pa·s)" value={viscosity} onChange={setViscosity}/></div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Re = ρvD/μ. Flow-regime ranges shown are approximate conventions for internal pipe flow; geometry and inlet conditions can affect transition.</small></div>;
}

export function NumberBaseUtility() {
  const [input, setInput] = useState("255"), [from, setFrom] = useState(10), [to, setTo] = useState(16); let result = "—", error = "";
  try { result = convertIntegerBase(input, from, to); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the number and base."; }
  const bases: Array<[number, string]> = [[2,"Binary"],[8,"Octal"],[10,"Decimal"],[16,"Hexadecimal"]];
  const allResults = bases.map(([base, label]) => {
    try { return { label, value: convertIntegerBase(input, from, base) }; }
    catch { return { label, value: "invalid input" }; }
  });
  return <div className="utility-chemistry">
    <div className="utility-chem-grid"><label className="utility-chem-field"><span>From base</span><select value={from} onChange={event => setFrom(Number(event.target.value))}>{bases.map(([base,label])=><option key={base} value={base}>{label}</option>)}</select></label><label className="utility-chem-field"><span>To base</span><select value={to} onChange={event => setTo(Number(event.target.value))}>{bases.map(([base,label])=><option key={base} value={base}>{label}</option>)}</select></label></div>
    <Field label="Whole number" value={input} onChange={setInput} inputMode="text"/>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    <div className="utility-data-results" aria-label="All base equivalents"><div><span>Binary (base 2)</span><strong>{allResults[0]!.value}</strong></div><div><span>Octal (base 8)</span><strong>{allResults[1]!.value}</strong></div><div><span>Decimal (base 10)</span><strong>{allResults[2]!.value}</strong></div><div><span>Hexadecimal (base 16)</span><strong>{allResults[3]!.value}</strong></div></div>
    <small>Converts signed integers using exact arbitrary-precision arithmetic. Hexadecimal output uses uppercase digits; decimal fractions are not supported.</small>
  </div>;
}
