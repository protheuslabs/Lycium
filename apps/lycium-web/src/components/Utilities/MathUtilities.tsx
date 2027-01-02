"use client";

import { useEffect, useState } from "react";
import type { UtilityComponentProps } from "./utilityRegistry";
import { UtilityLineChart } from "./UtilityLineChart";
import { analyzeSignificantFigures, convertScientificNotation, formatFraction, fractionDecimal, fractionDecimalIsExact, fractionOperation, normalizeSignificantLiteral, percentageChange, percentageOf, reversePercentage, roundSignificantFigures, significantFigureOperation, solveQuadratic, quadraticPreview } from "./mathUtilityModel";
import "./utilityVisuals.css";

function MathField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="utility-chem-field"><span>{label}</span><input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder ?? "0"}/></label>;
}
function MathValue({ label, value }: { label: string; value: string }) { return <div className="utility-math-value"><span>{label}</span><output>{value || "—"}</output></div>; }
function MathResult({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function MathError({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function StackedFraction({ value }: { value: string }) {
  const match = value.match(/^(−?)(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (!match) return <span>{value}</span>;
  const [, sign, whole, numerator, denominator] = match;
  return <span className="utility-stacked-fraction" role="img" aria-label={`${sign ? "negative " : ""}${whole ? `${whole} and ` : ""}${numerator} over ${denominator}`}><span className="utility-stacked-whole">{sign}{whole ?? ""}</span><span className="utility-stacked-body"><span className="utility-stacked-numerator">{numerator}</span><span className="utility-stacked-bar"/><span className="utility-stacked-denominator">{denominator}</span></span></span>;
}

export function FractionCalculatorUtility() {
  const [left, setLeft] = useState("1 1/2"), [right, setRight] = useState("3/4"), [operation, setOperation] = useState<"+"|"−"|"×"|"÷">("+");
  let result = "—", error = "", stackMatch = "—";
  try {
    const fraction = fractionOperation(left, right, operation);
    stackMatch = formatFraction(fraction);
    result = `${stackMatch} ${fractionDecimalIsExact(fraction) ? "=" : "≈"} ${fractionDecimal(fraction)}`;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the fraction inputs."; }
  return <div className="utility-chemistry"><MathField label="First fraction" value={left} onChange={setLeft} placeholder="e.g. 1 1/2"/><label className="utility-chem-field"><span>Operation</span><select value={operation} onChange={event => setOperation(event.target.value as typeof operation)}><option>+</option><option>−</option><option>×</option><option>÷</option></select></label><MathField label="Second fraction" value={right} onChange={setRight} placeholder="e.g. 3/4"/><StackedFraction value={stackMatch}/><MathResult>{result}</MathResult><MathError>{error}</MathError><small>Enter integers, finite decimals (0.75), repeating decimals (0.(3)), fractions (3/4), or mixed numbers (1 1/2). Fractions are exact; rounded decimals use ≈.</small></div>;
}

function requiredDecimal(input: string, label: string) {
  const literal = input.trim().replace(/−/g, "-");
  if (!literal) throw new Error(`Enter ${label}.`);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(literal)) throw new Error(`Use a decimal number for ${label}.`);
  return Number(literal);
}

type PercentageMode = "of" | "change" | "reverse";
export function PercentageCalculatorUtility() {
  const [active, setActive] = useState<PercentageMode>("of");
  const [ofRate, setOfRate] = useState("15"), [ofBase, setOfBase] = useState("100");
  const [fromVal, setFromVal] = useState("100"), [toVal, setToVal] = useState("120");
  const [partVal, setPartVal] = useState("15"), [partRate, setPartRate] = useState("15");

  const evalRow = (fn: () => string) => {
    try { return { value: fn(), error: "" }; }
    catch (cause) { return { value: "—", error: cause instanceof Error ? cause.message : "Check the values." }; }
  };

  const ofOut = evalRow(() => String(Number(percentageOf(requiredDecimal(ofBase, "the base value"), requiredDecimal(ofRate, "the percentage")).toPrecision(10))));
  const changeOut = evalRow(() => `${percentageChange(requiredDecimal(fromVal, "the starting value"), requiredDecimal(toVal, "the ending value")).toFixed(2)}%`);
  const reverseOut = evalRow(() => String(Number(reversePercentage(requiredDecimal(partVal, "the part value"), requiredDecimal(partRate, "the percentage")).toPrecision(10))));
  const activeOut = active === "of" ? ofOut : active === "change" ? changeOut : reverseOut;

  return <div className="utility-chemistry">
    <div className="utility-nl-equations">
      <div className="utility-nl-row" data-active={active === "of"} onFocus={() => setActive("of")}>
        <span>What is</span>
        <input aria-label="Percentage of value rate (%)" inputMode="decimal" value={ofRate} onChange={event => { setActive("of"); setOfRate(event.target.value); }}/>
        <span>% of</span>
        <input aria-label="Base value" inputMode="decimal" value={ofBase} onChange={event => { setActive("of"); setOfBase(event.target.value); }}/>
        <span>?</span>
        <strong className="utility-nl-answer">= {ofOut.value}</strong>
      </div>
      <div className="utility-nl-row" data-active={active === "change"} onFocus={() => setActive("change")}>
        <span>Percentage change from</span>
        <input aria-label="Starting value" inputMode="decimal" value={fromVal} onChange={event => { setActive("change"); setFromVal(event.target.value); }}/>
        <span>to</span>
        <input aria-label="Ending value" inputMode="decimal" value={toVal} onChange={event => { setActive("change"); setToVal(event.target.value); }}/>
        <strong className="utility-nl-answer">= {changeOut.value}</strong>
      </div>
      <div className="utility-nl-row" data-active={active === "reverse"} onFocus={() => setActive("reverse")}>
        <input aria-label="Part value" inputMode="decimal" value={partVal} onChange={event => { setActive("reverse"); setPartVal(event.target.value); }}/>
        <span>is</span>
        <input aria-label="Part percentage (%)" inputMode="decimal" value={partRate} onChange={event => { setActive("reverse"); setPartRate(event.target.value); }}/>
        <span>% of what original value?</span>
        <strong className="utility-nl-answer">= {reverseOut.value}</strong>
      </div>
    </div>
    <MathResult>{activeOut.value}</MathResult>
    <MathError>{activeOut.error}</MathError>
    <small>Edit any natural-language equation directly; the highlighted equation updates the main result readout.</small>
  </div>;
}

export function ScientificNotationUtility({ initialInput = "0.00042" }: UtilityComponentProps) {
  const [input, setInput] = useState(initialInput || "0.00042");
  const [copyStatus, setCopyStatus] = useState("");
  useEffect(() => { setInput(initialInput || "0.00042"); setCopyStatus(""); }, [initialInput]);
  const copyNotation = async (label: string, value: string) => {
    try { await navigator.clipboard.writeText(value); setCopyStatus(`${label} copied.`); }
    catch { setCopyStatus("Clipboard unavailable. Select and copy the value manually."); }
  };
  let values: ReturnType<typeof convertScientificNotation> | null = null, error = "";
  try { values = convertScientificNotation(input); } catch (cause) { error = cause instanceof Error ? cause.message : "Enter a finite number."; }
  const { coefficient = "", exponent = 0 } = values ?? {};
  const noShift = exponent === 0, shift = Math.abs(exponent), direction = exponent < 0 ? "right" : "left";
  return <div className="utility-chemistry"><MathField label="Number" value={input} onChange={value => { setInput(value); setCopyStatus(""); }} placeholder="e.g. 0.00042"/><div className="utility-chem-grid utility-math-values"><MathValue label="Standard notation" value={values?.standard ?? ""}/><MathValue label="Scientific notation" value={values?.scientific ?? ""}/><MathValue label="Engineering notation" value={values?.engineering ?? ""}/></div>{values && <div className="utility-chip-row">{([["Standard notation", values.standard], ["Scientific notation", values.scientific], ["Engineering notation", values.engineering]] as const).map(([label, value]) => <button key={label} className="utility-chip" type="button" onClick={() => void copyNotation(label, value)}>Copy {label.toLowerCase()}</button>)}</div>}{copyStatus && <p role="status">{copyStatus}</p>}{values&&<div className="utility-decimal-shift" aria-label={noShift?"No decimal shift is needed.":`Move the decimal ${shift} places ${direction} to make ${coefficient}`}><span>Standard</span><strong>{values.standard}</strong><span aria-hidden="true">→</span><span>Normalized</span><strong>{coefficient}</strong><small>{noShift?"No decimal shift is needed.":`Move the decimal ${shift} place${shift===1?"":"s"} ${direction}; the exponent is ${exponent}.`}</small></div>}<MathError>{error}</MathError><small>Paste a decimal, E notation, or a value like 4.2 × 10⁻⁴. For nonzero values, the scientific coefficient has magnitude from 1 to less than 10; engineering exponents are multiples of three. Results are rounded to 10 significant digits.</small></div>;
}

type SigMode = "count" | "round" | "+" | "−" | "×" | "÷";
function SigFigDigits({ label, input }: { label: string; input: string }) {
  let analysis: ReturnType<typeof analyzeSignificantFigures> | null = null;
  try { analysis = analyzeSignificantFigures(input); } catch { return null; }
  return <div className="utility-sigfig-row">
    <span className="utility-sigfig-digits" aria-label={`${label}: ${analysis.count} significant figures`}>
      {analysis.tokens.map((token, idx) => (
        <span key={idx} className="utility-sigfig-digit" data-kind={token.kind}>{token.char}</span>
      ))}
    </span>
    <small>{analysis.count} sig fig{analysis.count === 1 ? "" : "s"}</small>
  </div>;
}

export function SignificantFiguresUtility() {
  const [mode, setMode] = useState<SigMode>("round"), [first, setFirst] = useState("1.2345"), [second, setSecond] = useState("2.1"), [figures, setFigures] = useState("3");
  let result = "—", error = "", firstAnalysis: ReturnType<typeof analyzeSignificantFigures> | null = null;
  let secondAnalysis: ReturnType<typeof analyzeSignificantFigures> | null = null;
  try {
    firstAnalysis = analyzeSignificantFigures(first);
    if (mode !== "count" && mode !== "round") secondAnalysis = analyzeSignificantFigures(second);
    if (mode === "count") result = `${firstAnalysis.count} significant figures`;
    else if (mode === "round") result = roundSignificantFigures(Number(normalizeSignificantLiteral(first)), Number(figures));
    else result = String(significantFigureOperation(Number(normalizeSignificantLiteral(first)), Number(normalizeSignificantLiteral(second)), mode, first, second));
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the values."; }
  const hasAmbiguous = Boolean(firstAnalysis?.ambiguousTrailingZeros || secondAnalysis?.ambiguousTrailingZeros);
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Operation</span><select value={mode} onChange={event => setMode(event.target.value as SigMode)}><option value="count">Count significant figures</option><option value="round">Round to significant figures</option><option value="+">Add</option><option value="−">Subtract</option><option value="×">Multiply</option><option value="÷">Divide</option></select></label>
    <MathField label="First value" value={first} onChange={setFirst}/>
    {mode !== "count" && mode !== "round" && <MathField label="Second value" value={second} onChange={setSecond}/>}
    {mode === "round" && <MathField label="Significant figures (1–15)" value={figures} onChange={setFigures}/>}
    <MathResult>{result}</MathResult>
    <MathError>{error}</MathError>
    {firstAnalysis && <div className="utility-sigfig-box" aria-label="Significant digit breakdown">
      <SigFigDigits label="First value" input={first}/>
      {secondAnalysis && <SigFigDigits label="Second value" input={second}/>}
      <div className="utility-sigfig-legend">
        <span><i style={{ background: "#10b981" }}/>Significant</span>
        <span><i style={{ background: "#94a3b8" }}/>Leading / placeholder</span>
        <span><i style={{ background: "#f59e0b" }}/>Ambiguous trailing zero</span>
      </div>
      {hasAmbiguous && <small>Trailing zeros in a whole number without a decimal point are ambiguous (here treated as placeholders). Write a trailing decimal point (e.g. <code>1200.</code>) or scientific notation (e.g. <code>1.20e3</code>) to make precision explicit.</small>}
    </div>}
    <small>Addition and subtraction follow decimal-place precision; multiplication and division follow significant-figure precision.</small>
  </div>;
}

export function QuadraticSolverUtility() {
  const [a, setA] = useState("1"), [b, setB] = useState("-5"), [c, setC] = useState("6");
  let result = "—", error = "";
  let rootA = 0, rootB = 0, rootC = 0;
  let solution: ReturnType<typeof solveQuadratic> | undefined;
  try {
    rootA = requiredDecimal(a, "coefficient a");
    rootB = requiredDecimal(b, "coefficient b");
    rootC = requiredDecimal(c, "coefficient c");
    solution = solveQuadratic(rootA, rootB, rootC);
    result = solution.kind === "all" ? "Every real number is a solution."
      : solution.kind === "none" ? "No solution."
      : solution.kind === "complex" ? solution.roots.map(root => `${root.real.toPrecision(6)} ${root.imaginary < 0 ? "−" : "+"} ${Math.abs(root.imaginary).toPrecision(6)}i`).join("; ")
      : solution.roots.map(root => `x = ${Number(root.real.toPrecision(10))}`).join("; ");
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the coefficients."; }
  const realSolution = solution?.kind === "two-real" || solution?.kind === "repeated" ? solution : undefined;
  const preview = solution && rootA !== 0 ? quadraticPreview(rootA, rootB, rootC) : null;
  return <div className="utility-chemistry"><p className="utility-equation-preview">ax² + bx + c = 0</p><div className="utility-chem-grid"><MathField label="a" value={a} onChange={setA}/><MathField label="b" value={b} onChange={setB}/><MathField label="c" value={c} onChange={setC}/></div><MathResult>{result}</MathResult><MathError>{error}</MathError>{preview && <UtilityLineChart title="Parabola preview" xLabel={`x (${Number(preview.minX.toPrecision(6))} to ${Number(preview.maxX.toPrecision(6))})`} yLabel="f(x)" series={[{label:"f(x)",values:preview.points,color:"#5b8def"}]} marker={{fraction:0.5,label:`Vertex (${Number(preview.vertexX.toPrecision(6))}, ${Number(preview.vertexY.toPrecision(6))})`}}/>}{solution && rootA !== 0 && !preview && <p className="utility-finance-detail">Preview outside the supported plotting range.</p>}{realSolution && <p className="utility-finance-detail">{realSolution.kind === "repeated" ? "Repeated root at the vertex; the parabola touches the x-axis." : `Two real roots separated by ${Number(Math.abs(realSolution.roots[1]!.real - realSolution.roots[0]!.real).toPrecision(4)).toString()} along the x-axis.`}</p>}{solution?.kind === "complex" && <p className="utility-finance-detail">Complex roots: the parabola does not cross the x-axis.</p>}<small>Supports real and complex roots, linear equations when a = 0, and degenerate cases.</small></div>;
}
