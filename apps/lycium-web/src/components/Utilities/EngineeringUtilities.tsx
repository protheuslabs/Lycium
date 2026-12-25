"use client";

import { useState } from "react";
import { calculateResistance, parseResistanceList, decodeResistorBands, encodeResistorOhms, siPrefixDisplay, solveElectricalPowerWithPrefixes, solveOhmsLaw, solveVoltageDivider } from "./engineeringUtilityModel";
import type { DividerVariable, OhmVariable, PowerVariable, ResistorBandCount, ResistorColor, SiPrefix } from "./engineeringUtilityModel";

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <label className="utility-chem-field"><span>{label}</span><input inputMode="text" value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Result({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function parseSiNumber(input: string) {
  const trimmed = input.trim().replace(/,/g, "");
  const match = trimmed.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)([fpnumkKMGT]?)$/);
  if (!match) return Number(trimmed);
  const scale: Record<string, number> = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12 };
  return Number(match[1]) * (scale[match[2] ?? ""] ?? 1);
}
function parseInputs<T extends string>(values: Record<T, string>) { return Object.fromEntries((Object.keys(values) as T[]).map(key => [key, values[key].trim() === "" ? null : parseSiNumber(values[key])])) as Record<T, number | null>; }
function format(value: number, unit: string) { return `${Number(value.toPrecision(7))} ${unit}`; }

const ohmLabels: Record<OhmVariable, string> = { voltage: "Voltage (V)", current: "Current (A)", resistance: "Resistance (Ω)" };
export function OhmsLawUtility() {
  const [unknown, setUnknown] = useState<OhmVariable>("voltage"), [values, setValues] = useState<Record<OhmVariable, string>>({ voltage: "", current: "2", resistance: "6" });
  let result = "—", error = "", solved: number | null = null;
  try { solved=solveOhmsLaw(unknown, parseInputs(values)); result = format(solved, { voltage: "V", current: "A", resistance: "Ω" }[unknown]); } catch (cause) { error = cause instanceof Error ? cause.message : "Check voltage, current, and resistance."; }
  const numeric = (key: OhmVariable) => key === unknown ? solved : parseSiNumber(values[key] || "");
  const shown=(key:OhmVariable)=>{ const value = numeric(key); return value === null || !Number.isFinite(value) ? "—" : format(value,{voltage:"V",current:"A",resistance:"Ω"}[key]); };
  const voltage = numeric("voltage"), current = numeric("current");
  const power = voltage !== null && current !== null && Number.isFinite(voltage) && Number.isFinite(current) ? voltage * current : null;
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as OhmVariable; setUnknown(next); setValues(old => ({ ...old, [next]: "" })); }}><option value="voltage">Voltage</option><option value="current">Current</option><option value="resistance">Resistance</option></select></label><div className="utility-chem-grid">{(Object.keys(ohmLabels) as OhmVariable[]).map(key => <Field key={key} label={ohmLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result>{power !== null && Number.isFinite(power) && <p className="utility-finance-detail">Power P = VI = {format(power, "W")}</p>}<ErrorMessage>{error}</ErrorMessage><figure className="utility-circuit-visual"><figcaption>Ohm’s law circuit</figcaption><svg viewBox="0 0 640 150" role="img" aria-label={`Series circuit using V = I times R. Voltage ${shown("voltage")}; current ${shown("current")}; resistance ${shown("resistance")}.`}><path className="utility-circuit-wire" d="M82 60H205M430 60H550V118H82V60 M82 60V76 M82 101V118 M165 118H220"/><path className="utility-circuit-resistor" d="M205 60l14-14 18 28 18-28 18 28 18-28 18 28 18-28 18 28 18-14h55"/><path className="utility-circuit-cell" d="M62 76h40M70 101h24"/><path className="utility-circuit-arrow" d="M250 118h110m-12-8 12 8-12 8"/><text x="35" y="91">V {shown("voltage")}</text><text x="305" y="30" textAnchor="middle">R {shown("resistance")}</text><text x="410" y="142" textAnchor="middle">I {shown("current")}</text></svg></figure><small>Uses V = IR. Leave the selected value blank and enter the other two; this calculator uses positive magnitudes. SI prefixes such as 2k, 10m, and 4.7M are accepted.</small></div>;
}

const colorChoices: ResistorColor[] = ["black", "brown", "red", "orange", "yellow", "green", "blue", "violet", "gray", "white", "gold", "silver"];
const colorLabels: Record<ResistorColor, string> = { black: "Black", brown: "Brown", red: "Red", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue", violet: "Violet", gray: "Gray", white: "White", gold: "Gold", silver: "Silver" };
const colorHex:Record<ResistorColor,string>={black:"#1d2025",brown:"#754326",red:"#d23c35",orange:"#e7802d",yellow:"#e6c642",green:"#3f9b65",blue:"#3476c5",violet:"#7952a4",gray:"#92979e",white:"#f4f1e8",gold:"#c9a13b",silver:"#c3c8ce"};
export function ResistorColorCodeUtility() {
  const [bandCount, setBandCount] = useState<ResistorBandCount>(4), [colors, setColors] = useState<ResistorColor[]>(["brown", "black", "red", "gold", "brown", "brown"]);
  const [lookup, setLookup] = useState("1000"), [lookupError, setLookupError] = useState("");
  let result = "—", error = "";
  const applyLookup = () => {
    try {
      const parsed = parseSiNumber(lookup);
      const next = encodeResistorOhms(parsed, bandCount);
      setColors(current => current.map((color, index) => next[index] ?? color));
      setLookupError("");
    } catch (cause) { setLookupError(cause instanceof Error ? cause.message : "Check the resistance value."); }
  };
  try { const decoded = decodeResistorBands(colors.slice(0, bandCount)); const value = decoded.resistanceOhms >= 1e6 ? `${Number((decoded.resistanceOhms / 1e6).toPrecision(5))} MΩ` : decoded.resistanceOhms >= 1e3 ? `${Number((decoded.resistanceOhms / 1e3).toPrecision(5))} kΩ` : `${Number(decoded.resistanceOhms.toPrecision(5))} Ω`; result = `${value} ±${decoded.tolerancePercent}%${decoded.temperatureCoefficientPpmPerC === undefined ? "" : ` · ${decoded.temperatureCoefficientPpmPerC} ppm/°C`}`; }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check the band colors."; }
  const significantCount=bandCount===4?2:3;
  const validFor=(index:number):ResistorColor[]=>index<significantCount?colorChoices.slice(0,10):index===significantCount?colorChoices:index===significantCount+1?(["brown","red","green","blue","violet","gray","gold","silver"] as ResistorColor[]):(["black","brown","red","orange","yellow","blue","violet"] as ResistorColor[]);
  const cycleBand=(index:number)=>setColors(old=>old.map((item,i)=>{if(i!==index)return item;const choices=validFor(index),current=choices.indexOf(item);return choices[(current+1+choices.length)%choices.length]!;}));
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Resistor bands</span><select value={bandCount} onChange={event => setBandCount(Number(event.target.value) as ResistorBandCount)}><option value={4}>4 bands</option><option value={5}>5 bands</option><option value={6}>6 bands</option></select></label><div className="utility-chem-grid"><label className="utility-chem-field"><span>Find bands for resistance (Ω)</span><input inputMode="decimal" value={lookup} onChange={event => setLookup(event.target.value)}/></label><button type="button" className="utility-chem-action" onClick={applyLookup}>Apply nearest bands</button></div><ErrorMessage>{lookupError}</ErrorMessage><figure className="utility-resistor-illustration"><figcaption>Click a colored band to cycle its value</figcaption><div className="utility-resistor-body" role="group" aria-label={`${bandCount}-band resistor. ${colors.slice(0,bandCount).map((color,i)=>`Band ${i+1} ${colorLabels[color]}`).join(", ")}`}><span className="utility-resistor-lead"/>{colors.slice(0, bandCount).map((color, index) => <button type="button" key={index} aria-label={`Band ${index+1}: ${colorLabels[color]}. Click to change color`} className="utility-resistor-band" style={{backgroundColor:colorHex[color]}} onClick={()=>cycleBand(index)}/>) }<span className="utility-resistor-lead"/></div></figure><div className="utility-resistor-bands">{colors.slice(0, bandCount).map((color, index) => <label className="utility-chem-field" key={index}><span>Band {index + 1}</span><select aria-label={`Band ${index + 1} color`} value={color} onChange={event => setColors(old => old.map((item, i) => i === index ? event.target.value as ResistorColor : item))}>{colorChoices.map(item => <option key={item} value={item}>{colorLabels[item]}</option>)}</select></label>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Four-band: 2 digits, multiplier, tolerance. Five/six-band: 3 digits, multiplier, tolerance; the sixth band is temperature coefficient. Click bands to cycle colors, or use the menus for direct selection.</small></div>;
}

function formatOhms(ohms: number) {
  if (ohms >= 1e6) return `${Number((ohms / 1e6).toPrecision(4))} MΩ`;
  if (ohms >= 1e3) return `${Number((ohms / 1e3).toPrecision(4))} kΩ`;
  return `${Number(ohms.toPrecision(4))} Ω`;
}

function ResistorZigzag({ x, y }: { x: number; y: number }) {
  return <path className="utility-circuit-resistor" d={`M${x} ${y}l6-9 8 18 8-18 8 18 8-18 8 18 6-9`}/>;
}

export function ResistanceUtility() {
  const [mode, setMode] = useState<"series" | "parallel">("series"), [input, setInput] = useState("10, 20");
  let result = "—", error = "", resistors: number[] = [], totalOhms: number | null = null;
  try {
    resistors = parseResistanceList(input);
    totalOhms = calculateResistance(resistors, mode);
    result = format(totalOhms, "Ω");
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check resistance values."; }
  const shown = resistors.slice(0, 5);
  const extraCount = resistors.length - shown.length;
  const displayCount = shown.length + (extraCount > 0 ? 1 : 0);

  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Configuration</span><select value={mode} onChange={event => setMode(event.target.value as typeof mode)}><option value="series">Series</option><option value="parallel">Parallel</option></select></label>
    <label className="utility-chem-field"><span>Resistances (Ω), comma or newline-separated</span><textarea rows={3} value={input} onChange={event => setInput(event.target.value)} /></label>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {totalOhms !== null && <figure className="utility-circuit-visual">
      <figcaption>{mode === "series" ? "Series" : "Parallel"} resistor schematic (Req = {formatOhms(totalOhms)})</figcaption>
      {mode === "series" ? (
        <svg viewBox={`0 0 ${Math.max(300, 60 + displayCount * 96)} 110`} role="img" aria-label={`Series circuit with ${resistors.length} resistors totaling ${formatOhms(totalOhms)}.`}>
          <line x1="20" y1="55" x2="40" y2="55" className="utility-circuit-wire"/>
          <circle cx="20" cy="55" r="3.5" className="utility-circuit-node"/>
          {shown.map((val, idx) => {
            const x = 40 + idx * 96;
            return <g key={idx}>
              <ResistorZigzag x={x} y={55}/>
              <line x1={x + 52} y1="55" x2={x + 96} y2="55" className="utility-circuit-wire"/>
              <text x={x + 26} y="28" textAnchor="middle">R{idx + 1}</text>
              <text x={x + 26} y="92" textAnchor="middle">{formatOhms(val)}</text>
            </g>;
          })}
          {extraCount > 0 && <g>
            <text x={40 + shown.length * 96 + 28} y="59" textAnchor="middle">+{extraCount} more</text>
            <line x1={40 + shown.length * 96 + 64} y1="55" x2={40 + displayCount * 96} y2="55" className="utility-circuit-wire"/>
          </g>}
          <circle cx={40 + displayCount * 96} cy="55" r="3.5" className="utility-circuit-node"/>
        </svg>
      ) : (
        <svg viewBox={`0 0 340 ${Math.max(120, 34 + displayCount * 42)}`} role="img" aria-label={`Parallel circuit with ${resistors.length} branches totaling ${formatOhms(totalOhms)}.`}>
          {(() => {
            const topY = 30, botY = 30 + (displayCount - 1) * 42, midY = (topY + botY) / 2;
            return <>
              <line x1="24" y1={midY} x2="72" y2={midY} className="utility-circuit-wire"/>
              <line x1="268" y1={midY} x2="316" y2={midY} className="utility-circuit-wire"/>
              <circle cx="24" cy={midY} r="3.5" className="utility-circuit-node"/>
              <circle cx="316" cy={midY} r="3.5" className="utility-circuit-node"/>
              {displayCount > 1 && <><line x1="72" y1={topY} x2="72" y2={botY} className="utility-circuit-wire"/><line x1="268" y1={topY} x2="268" y2={botY} className="utility-circuit-wire"/></>}
              {shown.map((val, idx) => {
                const y = topY + idx * 42;
                return <g key={idx}>
                  <line x1="72" y1={y} x2="144" y2={y} className="utility-circuit-wire"/>
                  <ResistorZigzag x={144} y={y}/>
                  <line x1="196" y1={y} x2="268" y2={y} className="utility-circuit-wire"/>
                  <text x="108" y={y - 7} textAnchor="middle">R{idx + 1}</text>
                  <text x="232" y={y - 7} textAnchor="middle">{formatOhms(val)}</text>
                </g>;
              })}
              {extraCount > 0 && <g>
                <line x1="72" y1={botY} x2="268" y2={botY} className="utility-circuit-wire" strokeDasharray="4 4"/>
                <text x="170" y={botY - 8} textAnchor="middle">+{extraCount} more branches</text>
              </g>}
            </>;
          })()}
        </svg>
      )}
    </figure>}
    <small>For ideal resistors: series values add; parallel values combine by reciprocal sum. Supports up to 100 positive values.</small>
  </div>;
}

const dividerLabels: Record<DividerVariable, string> = { inputVoltage: "Input voltage (V)", r1: "Upper resistor R₁ (Ω)", r2: "Lower resistor R₂ (Ω)", outputVoltage: "Output voltage (V)" };
export function VoltageDividerUtility() {
  const [unknown, setUnknown] = useState<DividerVariable>("outputVoltage"), [values, setValues] = useState<Record<DividerVariable, string>>({ inputVoltage: "12", r1: "1000", r2: "2000", outputVoltage: "" });
  let result = "—", error = "", solved:number|null=null;
  try { solved=solveVoltageDivider(unknown, parseInputs(values)); result = format(solved, { inputVoltage: "V", r1: "Ω", r2: "Ω", outputVoltage: "V" }[unknown]); } catch (cause) { error = cause instanceof Error ? cause.message : "Check divider values."; }
  const shown=(key:DividerVariable)=>key===unknown?(solved===null?"—":format(solved,{inputVoltage:"V",r1:"Ω",r2:"Ω",outputVoltage:"V"}[key])):(values[key]?format(Number(values[key]),{inputVoltage:"V",r1:"Ω",r2:"Ω",outputVoltage:"V"}[key]):"—");
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as DividerVariable; setUnknown(next); setValues(old => ({ ...old, [next]: "" })); }}><option value="inputVoltage">Input voltage</option><option value="r1">Upper resistor R₁</option><option value="r2">Lower resistor R₂</option><option value="outputVoltage">Output voltage</option></select></label><div className="utility-chem-grid">{(Object.keys(dividerLabels) as DividerVariable[]).map(key => <Field key={key} label={dividerLabels[key]} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>)}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><figure className="utility-circuit-visual"><figcaption>Unloaded voltage divider</figcaption><svg viewBox="0 0 640 200" role="img" aria-label={`Voltage divider: input ${shown("inputVoltage")}; upper resistance R1 ${shown("r1")}; lower resistance R2 ${shown("r2")}; output voltage ${shown("outputVoltage")}.`}><path className="utility-circuit-wire" d="M128 35H320V48M320 91V105M320 147V165H128V35M320 105H510"/><path className="utility-circuit-resistor" d="M320 48l-14 7 28 9-28 9 28 9-14 9M320 105l-14 7 28 9-28 9 28 9-14 8"/><path className="utility-circuit-cell" d="M98 80h60M108 106h40M300 165h40m-34 7h28m-21 7h14"/><circle cx="320" cy="105" r="4" className="utility-circuit-node"/><circle cx="510" cy="105" r="4" className="utility-circuit-node"/><text x="72" y="96">Vin {shown("inputVoltage")}</text><text x="355" y="74">R₁ {shown("r1")}</text><text x="355" y="135">R₂ {shown("r2")}</text><text x="522" y="110">Vout {shown("outputVoltage")}</text></svg></figure><small>Vout = Vin × R₂/(R₁ + R₂), with R₁ above the output and R₂ to ground. Assumes an ideal source and no load on the output.</small></div>;
}

const powerBaseUnits: Record<PowerVariable, string> = { power: "W", voltage: "V", current: "A", resistance: "Ω" };
const powerNames: Record<PowerVariable, string> = { power: "Power", voltage: "Voltage", current: "Current", resistance: "Resistance" };
const SI_PREFIXES: SiPrefix[] = ["u", "m", "", "k", "M"];

export function ElectricalPowerUtility() {
  const [unknown, setUnknown] = useState<PowerVariable>("power");
  const [values, setValues] = useState<Record<PowerVariable, string>>({ power: "", voltage: "12", current: "2", resistance: "" });
  const [prefixes, setPrefixes] = useState<Record<PowerVariable, SiPrefix>>({ power: "", voltage: "", current: "", resistance: "" });
  let result = "—", error = "", baseNote = "";
  const unitFor = (key: PowerVariable) => `${siPrefixDisplay(prefixes[key])}${powerBaseUnits[key]}`;
  try {
    const solved = solveElectricalPowerWithPrefixes(unknown, parseInputs(values), prefixes);
    result = format(solved.value, unitFor(unknown));
    if (Object.values(prefixes).some(prefix => prefix !== "")) {
      baseNote = `Base SI result: ${format(solved.baseValue, powerBaseUnits[unknown])}.`;
    }
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check electrical values."; }
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Solve for</span><select value={unknown} onChange={event => { const next = event.target.value as PowerVariable; setUnknown(next); setValues(old => ({ ...old, [next]: "" })); }}><option value="power">Power</option><option value="voltage">Voltage</option><option value="current">Current</option><option value="resistance">Resistance</option></select></label>
    <div className="utility-chem-grid">
      {(Object.keys(powerNames) as PowerVariable[]).map(key => (
        <div key={key} className="utility-unit-field">
          <Field label={`${powerNames[key]} (${unitFor(key)})`} value={values[key]} onChange={value => setValues(old => ({ ...old, [key]: value }))}/>
          <label className="utility-chem-field">
            <span>Unit</span>
            <select aria-label={`${powerNames[key]} unit`} value={prefixes[key]} onChange={event => setPrefixes(old => ({ ...old, [key]: event.target.value as SiPrefix }))}>
              {SI_PREFIXES.map(prefix => <option key={prefix || "base"} value={prefix}>{siPrefixDisplay(prefix)}{powerBaseUnits[key]}</option>)}
            </select>
          </label>
        </div>
      ))}
    </div>
    <Result>{result}</Result>
    {baseNote && <p className="utility-finance-detail">{baseNote}</p>}
    <ErrorMessage>{error}</ErrorMessage>
    <small>Uses P = VI and Ohm’s law. Select SI prefixes (µ, m, base, k, M) directly; inputs convert automatically before solving.</small>
  </div>;
}
