"use client";

import { useState } from "react";
import { calculatePipeReynolds, calculateStressStrain, calculateTorque, convertIntegerBase, solveKinematicsProfile, stressInputsToSI } from "./EngineeringAdvancedUtilityModel";
import type { KinematicsEquation, KinematicsProfile, KinematicsUnknown, StressInputUnits } from "./EngineeringAdvancedUtilityModel";
import { UtilityLineChart } from "./UtilityLineChart";
import "./utilityVisuals.css";

function Field({ label, value, onChange, inputMode = "decimal" }: { label: string; value: string; onChange: (value: string) => void; inputMode?: "decimal" | "text" }) { return <label className="utility-chem-field"><span>{label}</span><input inputMode={inputMode} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Result({ children }: { children: React.ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function numericValues<T extends string>(values: Record<T, string>) { return Object.fromEntries((Object.entries(values) as [T, string][]).map(([key, value]) => [key, value.trim() === "" ? null : Number(value)])) as Record<T, number | null>; }
const kinematicLabels: Record<KinematicsUnknown, string> = { initialVelocity: "Initial velocity u (m/s)", finalVelocity: "Final velocity v (m/s)", acceleration: "Acceleration a (m/s²)", time: "Time t (s)", displacement: "Displacement s (m)" };

export function KinematicsUtility() {
  const [equation, setEquation] = useState<KinematicsEquation>("velocity"), [unknown, setUnknown] = useState<KinematicsUnknown>("finalVelocity"), [values, setValues] = useState<Record<KinematicsUnknown, string>>({ initialVelocity: "0", finalVelocity: "", acceleration: "9.81", time: "2", displacement: "" });
  const keys: KinematicsUnknown[] = equation === "velocity" ? ["initialVelocity", "finalVelocity", "acceleration", "time"] : ["initialVelocity", "acceleration", "time", "displacement"];
  let result = "—", error = "", profile: KinematicsProfile | null = null;
  try {
    profile = solveKinematicsProfile(equation, unknown, numericValues(values));
    result = `${Number(profile.solvedValue.toPrecision(7))} ${unknown === "time" ? "s" : unknown === "acceleration" ? "m/s²" : unknown === "displacement" ? "m" : "m/s"}`;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the motion values."; }
  const switchUnknown = (next: KinematicsUnknown) => {
    if (next === unknown) return;
    // Make the just-solved quantity available as an input for the next equation.
    setValues(old => ({ ...old, ...(profile ? {
      initialVelocity: String(profile.initialVelocity), finalVelocity: String(profile.finalVelocity),
      acceleration: String(profile.acceleration), time: String(profile.time), displacement: String(profile.displacement),
    } : {}), [next]: "" }));
    setUnknown(next);
  };
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Equation</span><select value={equation} onChange={event => { const next = event.target.value as KinematicsEquation; setEquation(next); switchUnknown(next === "velocity" ? "finalVelocity" : "displacement"); }}><option value="velocity">v = u + at</option><option value="displacement">s = ut + ½at²</option></select></label>
    <label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => switchUnknown(event.target.value as KinematicsUnknown)}>{keys.map(key => <option key={key} value={key}>{kinematicLabels[key]}</option>)}</select></label>
    <div className="utility-chem-grid">{keys.filter(key => key !== unknown).map(key => <Field key={key} label={kinematicLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {profile && profile.time >= 0 && <div className="utility-kinematics-plots">
      <UtilityLineChart title="Position vs. time x(t)" xLabel={`Time t (0 to ${Number(profile.time.toPrecision(4))} s)`} yLabel="Position (m)" series={[{ label: `x(t) · final ${Number(profile.displacement.toPrecision(4))} m`, values: profile.positions, color: "#3b82f6" }]} marker={{ fraction: 1, label: `t = ${Number(profile.time.toPrecision(4))} s` }}/>
      <UtilityLineChart title="Velocity vs. time v(t)" xLabel={`Time t (0 to ${Number(profile.time.toPrecision(4))} s)`} yLabel="Velocity (m/s)" series={[{ label: `v(t) · final ${Number(profile.finalVelocity.toPrecision(4))} m/s`, values: profile.velocities, color: "#10b981" }]} marker={{ fraction: 1, label: `t = ${Number(profile.time.toPrecision(4))} s` }}/>
    </div>}
    <small>Constant acceleration in one dimension; displacement is signed. Time is selected as the earliest nonnegative solution.</small>
  </div>;
}

export function TorqueUtility() {
  const [force, setForce] = useState("10"), [arm, setArm] = useState("0.5"), [angle, setAngle] = useState("90");
  let result = "—", error = "", torqueVal: number | null = null;
  const fNum = Number(force), rNum = Number(arm), thetaDeg = Number(angle);
  try {
    torqueVal = calculateTorque(fNum, rNum, thetaDeg);
    result = `${Number(torqueVal.toPrecision(7))} N·m`;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check force, arm, and angle."; }
  const validIllustration = torqueVal !== null;
  const thetaRad = (validIllustration ? thetaDeg : 90) * Math.PI / 180;
  const pivotX = 58, pivotY = 126, armLenPx = validIllustration && rNum === 0 ? 0 : 148;
  const tipX = pivotX + armLenPx, tipY = pivotY;
  const forceLenPx = validIllustration && fNum === 0 ? 0 : 72;
  const fx = tipX + forceLenPx * Math.cos(thetaRad), fy = tipY - forceLenPx * Math.sin(thetaRad);
  const arcR = 26;
  const arcEndX = tipX + arcR * Math.cos(thetaRad), arcEndY = tipY - arcR * Math.sin(thetaRad);
  const clampedAngle = Number.isFinite(thetaDeg) ? Math.min(180, Math.max(0, thetaDeg)) : 90;

  return <div className="utility-chemistry">
    <div className="utility-chem-grid"><Field label="Force (N)" value={force} onChange={setForce}/><Field label="Lever arm (m)" value={arm} onChange={setArm}/><Field label="Angle between force and arm (°)" value={angle} onChange={setAngle}/></div>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {validIllustration && <figure className="utility-diagram-card">
      <figcaption>Adjustable torque illustration · τ = rF sin θ = {Number(torqueVal!.toPrecision(5))} N·m</figcaption>
      <svg viewBox="0 0 340 175" role="img" aria-label={`Torque diagram: pivot at left, lever arm ${arm} m, force ${force} N at ${angle} degrees, torque ${Number(torqueVal!.toPrecision(5))} N·m.`}>
        <line x1={tipX} y1={tipY} x2={tipX + 46} y2={tipY} className="utility-diagram-axis utility-diagram-axis-z"/>
        <line x1={pivotX} y1={pivotY} x2={tipX} y2={tipY} stroke="var(--lycium-color-text)" strokeWidth="5" strokeLinecap="round"/>
        <circle cx={pivotX} cy={pivotY} r="7" fill="var(--lycium-color-accent)"/>
        <text x={pivotX} y={pivotY + 22} textAnchor="middle" className="utility-diagram-label">Pivot</text>
        <text x={pivotX + armLenPx / 2} y={pivotY + 18} textAnchor="middle" className="utility-diagram-label">r = {arm} m</text>
        {forceLenPx > 0 && <>
          {thetaDeg > 0 && thetaDeg < 180 && <path d={`M ${tipX + arcR} ${tipY} A ${arcR} ${arcR} 0 0 0 ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}`} fill="none" stroke="#f59e0b" strokeWidth="1.8"/>}
          <line x1={tipX} y1={tipY} x2={fx} y2={fy} stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round"/>
          <circle cx={fx} cy={fy} r="4.5" fill="#ef4444"/>
          <text x={fx + 10} y={fy - 6} fill="#ef4444" fontSize="11" fontWeight="700">F = {force} N</text>
          <text x={tipX + 34} y={tipY - 12} fill="#f59e0b" fontSize="10" fontWeight="700">θ = {angle}°</text>
        </>}
      </svg>
      <label className="utility-angle-slider">
        <span>Angle θ ({Math.round(clampedAngle)}°)</span>
        <input type="range" min="0" max="180" step="1" aria-label="Adjust angle (°)" value={clampedAngle} onChange={event => setAngle(event.target.value)}/>
      </label>
    </figure>}
    <small>Torque magnitude τ = rF sin θ; the angle is measured between the force vector and lever arm.</small>
  </div>;
}

export function StressStrainUtility() {
  const [force, setForce] = useState("1000"), [area, setArea] = useState("0.0001"), [length, setLength] = useState("1"), [extension, setExtension] = useState("0.0005");
  const [units, setUnits] = useState<StressInputUnits>("si");
  const lengthUnit = units === "si" ? "m" : "mm", areaUnit = `${lengthUnit}²`;
  const switchUnits = (next: StressInputUnits) => {
    if (next === units) return;
    const convert = (text: string, scale: number) => {
      if (!text.trim() || !Number.isFinite(Number(text))) return text;
      const value = next === "laboratory" ? Number(text) * scale : Number(text) / scale;
      return Number.isFinite(value) ? String(Number(value.toPrecision(15))) : "";
    };
    setArea(convert(area, 1e6)); setLength(convert(length, 1000)); setExtension(convert(extension, 1000)); setUnits(next);
  };
  let values: ReturnType<typeof calculateStressStrain> | null = null, error = "";
  try { values = calculateStressStrain(...stressInputsToSI([force, area, length, extension], units)); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the material values."; }
  const extNum = Number(extension), lenNum = Number(length);
  const deltaPx = values ? (extNum === 0 ? 0 : Math.min(64, Math.max(8, (extNum / lenNum) * 1800))) : 0;
  const baseWidth = 170, x0 = 44;

  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Specimen units</span><select value={units} onChange={event => switchUnits(event.target.value as StressInputUnits)}><option value="si">SI (m, m²)</option><option value="laboratory">Laboratory (mm, mm²)</option></select></label>
    <div className="utility-chem-grid"><Field label="Tensile force (N)" value={force} onChange={setForce}/><Field label={`Cross-sectional area (${areaUnit})`} value={area} onChange={setArea}/><Field label={`Original length (${lengthUnit})`} value={length} onChange={setLength}/><Field label={`Extension (${lengthUnit})`} value={extension} onChange={setExtension}/></div>
    <Result>{values ? `Stress ${Number((values.stressPa / 1e6).toPrecision(6))} MPa · Strain ${Number(values.strain.toPrecision(6))} · E ${values.youngsModulusPa === null ? "undefined at zero strain" : `${Number((values.youngsModulusPa / 1e9).toPrecision(6))} GPa`}` : "—"}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {values && <figure className="utility-diagram-card">
      <figcaption>Tensile specimen illustration (deformation exaggerated for clarity)</figcaption>
      <svg viewBox="0 0 360 140" role="img" aria-label={`Tensile specimen of original length ${length} ${lengthUnit}, area ${area} ${areaUnit}, loaded by ${force} N, extending by ${extension} ${lengthUnit}.`}>
        <line x1={x0} y1="24" x2={x0} y2="108" stroke="var(--lycium-color-text)" strokeWidth="4"/>
        <rect x={x0} y="44" width={baseWidth + deltaPx} height="40" rx="3" fill="color-mix(in srgb,#3b82f6 25%,transparent)" stroke="#3b82f6" strokeWidth="2"/>
        <rect x={x0} y="44" width={baseWidth} height="40" fill="none" stroke="var(--lycium-color-text-muted)" strokeWidth="1.5" strokeDasharray="4 3"/>
        <line x1={x0 + baseWidth + deltaPx} y1="64" x2={x0 + baseWidth + deltaPx + 42} y2="64" stroke="#ef4444" strokeWidth="2.6"/>
        <polygon points={`${x0 + baseWidth + deltaPx + 48},64 ${x0 + baseWidth + deltaPx + 39},59 ${x0 + baseWidth + deltaPx + 39},69`} fill="#ef4444"/>
        <text x={x0 + baseWidth + deltaPx + 24} y="53" textAnchor="middle" fill="#ef4444" fontSize="10" fontWeight="700">F = {force} N</text>
        <text x={x0 + baseWidth / 2} y="34" textAnchor="middle" className="utility-diagram-label">A = {area} {areaUnit}</text>
        <text x={x0 + baseWidth / 2} y="102" textAnchor="middle" className="utility-diagram-label">L₀ = {length} {lengthUnit}</text>
        {deltaPx > 0 && <text x={x0 + baseWidth + deltaPx / 2} y="102" textAnchor="middle" fill="#f59e0b" fontSize="10" fontWeight="700">ΔL = {extension} {lengthUnit}</text>}
      </svg>
    </figure>}
    <small>Engineering stress and strain; Young’s modulus is inferred only for nonzero extension. Assumes a uniform specimen and linear elastic response.</small>
  </div>;
}

export function ReynoldsNumberUtility() {
  const [density, setDensity] = useState("1000"), [velocity, setVelocity] = useState("1"), [diameter, setDiameter] = useState("0.01"), [viscosity, setViscosity] = useState("0.001");
  let result = "—", error = "", answer: ReturnType<typeof calculatePipeReynolds> | null = null;
  try {
    answer = calculatePipeReynolds(Number(density), Number(velocity), Number(diameter), Number(viscosity));
    result = `${Number(answer.reynoldsNumber.toPrecision(7))} · ${answer.regime}`;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the flow values."; }
  const markerPercent = answer
    ? answer.reynoldsNumber < 2300
      ? (answer.reynoldsNumber / 2300) * 33.33
      : answer.reynoldsNumber <= 4000
        ? 33.33 + ((answer.reynoldsNumber - 2300) / 1700) * 33.34
        : Math.min(98, 66.67 + (Math.log10(answer.reynoldsNumber / 4000) / 2) * 31.33)
    : 0;

  return <div className="utility-chemistry">
    <div className="utility-chem-grid"><Field label="Fluid density ρ (kg/m³)" value={density} onChange={setDensity}/><Field label="Mean velocity v (m/s)" value={velocity} onChange={setVelocity}/><Field label="Pipe diameter D (m)" value={diameter} onChange={setDiameter}/><Field label="Dynamic viscosity μ (Pa·s)" value={viscosity} onChange={setViscosity}/></div>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {answer && <div className="utility-reynolds-scale" role="region" aria-label={`Flow regime ${answer.regime} at Reynolds number ${Number(answer.reynoldsNumber.toPrecision(5))}`}>
      <div className="utility-ph-scale-header">
        <strong>{answer.regime} flow</strong>
        <span>Re = {Number(answer.reynoldsNumber.toPrecision(5))}</span>
      </div>
      <div className="utility-reynolds-track">
        <span className="is-laminar">Laminar (&lt; 2,300)</span>
        <span className="is-transitional">Transitional</span>
        <span className="is-turbulent">Turbulent (&gt; 4,000)</span>
        <i className="utility-ph-scale-marker" style={{ left: `${markerPercent}%` }} title={`Re = ${Number(answer.reynoldsNumber.toPrecision(5))}`}/>
      </div>
      <div className="utility-ph-scale-ticks" aria-hidden="true">
        <span>0</span><span>2,300</span><span>4,000</span><span>10,000+</span>
      </div>
    </div>}
    <small>Re = ρvD/μ. Thresholds (2,300 and 4,000) assume steady incompressible flow in a circular pipe; surface roughness and inlet disturbances shift transition.</small>
  </div>;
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
    <button type="button" className="utility-chem-action" disabled={!!error || from === to || result.length > 4096} onClick={() => { setInput(result); setFrom(to); setTo(from); }}>Reverse conversion</button>{!error && result.length > 4096 && <small>Result exceeds the 4,096-character input limit for reversing.</small>}
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    <div className="utility-data-results" aria-label="All base equivalents"><div><span>Binary (base 2)</span><strong>{allResults[0]!.value}</strong></div><div><span>Octal (base 8)</span><strong>{allResults[1]!.value}</strong></div><div><span>Decimal (base 10)</span><strong>{allResults[2]!.value}</strong></div><div><span>Hexadecimal (base 16)</span><strong>{allResults[3]!.value}</strong></div></div>
    <small>Converts signed integers using exact arbitrary-precision arithmetic. Optional input prefixes: 0b for binary, 0o for octal, 0x for hexadecimal. Decimal fractions are not supported.</small>
  </div>;
}
