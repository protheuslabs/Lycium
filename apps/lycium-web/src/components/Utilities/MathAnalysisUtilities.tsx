"use client";

import { useState } from "react";
import { calculateDistribution, descriptiveStatistics, dotProduct, matrixAdd, matrixDeterminant, matrixInverse, matrixMultiply, matrixTranspose, normalizeVector, parseNumberList, parseNumericMatrix, solveLinearSystem, vectorAngleDegrees, vectorMagnitude, crossProduct } from "./mathAnalysisUtilityModel";
import type { DistributionKind, NumericMatrix, Vector3 } from "./mathAnalysisUtilityModel";

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="utility-chem-field"><span>{label}</span><input inputMode="decimal" value={value} onChange={event => onChange(event.target.value)}/></label>;
}
function TextArea({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return <label className="utility-chem-field"><span>{label}</span><textarea rows={rows} value={value} onChange={event => onChange(event.target.value)} spellCheck={false}/></label>;
}
function Result({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function numberLabel(value: number) { return Number.isFinite(value) ? String(Number(value.toPrecision(8))) : "Outside numeric range"; }

export function SimultaneousEquationUtility() {
  const [input, setInput] = useState("1,1,3;2,-1,0");
  let result = "—", error = "";
  try {
    const solution = solveLinearSystem(parseNumericMatrix(input));
    result = solution.kind === "none" ? "No solution." : solution.kind === "infinite" ? "Infinitely many solutions." : solution.solution.map((value, index) => `x${index + 1} = ${numberLabel(value)}`).join("; ");
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the augmented matrix."; }
  return <div className="utility-chemistry"><TextArea rows={2} label="Augmented matrix (one equation per row)" value={input} onChange={setInput}/><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Enter each row as comma-separated coefficients followed by the right-hand side; separate rows with semicolons.</small></div>;
}

type MatrixMode = "add" | "subtract" | "multiply" | "transpose" | "determinant" | "inverse";
function displayMatrix(matrix: NumericMatrix) { return matrix.map(row => row.map(numberLabel).join("\t")).join("\n"); }
export function MatrixCalculatorUtility() {
  const [aInput, setAInput] = useState("1,2;3,4"), [bInput, setBInput] = useState("5,6;7,8"), [mode, setMode] = useState<MatrixMode>("multiply");
  let result = "—", error = "";
  try {
    const a = parseNumericMatrix(aInput);
    const value = mode === "transpose" ? matrixTranspose(a)
      : mode === "determinant" ? matrixDeterminant(a)
      : mode === "inverse" ? matrixInverse(a)
      : mode === "add" ? matrixAdd(a, parseNumericMatrix(bInput))
      : mode === "subtract" ? matrixAdd(a, parseNumericMatrix(bInput), true)
      : matrixMultiply(a, parseNumericMatrix(bInput));
    result = typeof value === "number" ? numberLabel(value) : displayMatrix(value);
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check matrix entries and dimensions."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Operation</span><select value={mode} onChange={event => setMode(event.target.value as MatrixMode)}><option value="add">Add</option><option value="subtract">Subtract</option><option value="multiply">Multiply</option><option value="transpose">Transpose A</option><option value="determinant">Determinant of A</option><option value="inverse">Inverse of A</option></select></label><TextArea rows={2} label="Matrix A" value={aInput} onChange={setAInput}/>{!["transpose", "determinant", "inverse"].includes(mode) && <TextArea rows={2} label="Matrix B" value={bInput} onChange={setBInput}/>}<Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Use commas between columns and semicolons between rows. Supports matrices up to 8 × 8.</small></div>;
}

type VectorMode = "magnitude" | "normalize" | "dot" | "cross" | "angle";
function readVector(x: string, y: string, z: string): Vector3 {
  if (![x, y, z].every(value => value.trim() !== "" && Number.isFinite(Number(value)))) throw new Error("Vector components must be finite numbers.");
  return [Number(x), Number(y), Number(z)];
}
export function VectorCalculatorUtility() {
  const [a, setA] = useState(["1", "0", "0"]), [b, setB] = useState(["0", "1", "0"]), [mode, setMode] = useState<VectorMode>("angle");
  let result = "—", error = "";
  try {
    const first = readVector(...a as [string, string, string]);
    const value = mode === "magnitude" ? vectorMagnitude(first)
      : mode === "normalize" ? normalizeVector(first).map(numberLabel).join(", ")
      : mode === "dot" ? dotProduct(first, readVector(...b as [string, string, string]))
      : mode === "cross" ? crossProduct(first, readVector(...b as [string, string, string])).map(numberLabel).join(", ")
      : vectorAngleDegrees(first, readVector(...b as [string, string, string]));
    result = typeof value === "number" ? `${numberLabel(value)}${mode === "angle" ? "°" : ""}` : value;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check vector components."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Operation</span><select value={mode} onChange={event => setMode(event.target.value as VectorMode)}><option value="magnitude">Magnitude of A</option><option value="normalize">Normalize A</option><option value="dot">Dot product A · B</option><option value="cross">Cross product A × B</option><option value="angle">Angle between A and B</option></select></label><div className="utility-vector-grid"><fieldset><legend>Vector A</legend>{["x", "y", "z"].map((axis, index) => <Field key={axis} label={axis} value={a[index]!} onChange={value => setA(old => old.map((item, i) => i === index ? value : item))}/>)}</fieldset>{mode !== "magnitude" && mode !== "normalize" && <fieldset><legend>Vector B</legend>{["x", "y", "z"].map((axis, index) => <Field key={axis} label={axis} value={b[index]!} onChange={value => setB(old => old.map((item, i) => i === index ? value : item))}/>)}</fieldset>}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Vectors use three Cartesian components. Angles are reported in degrees.</small></div>;
}

export function DescriptiveStatisticsUtility() {
  const [input, setInput] = useState("2, 4, 4, 4, 5, 5, 7, 9");
  let summary: ReturnType<typeof descriptiveStatistics> | null = null, error = "";
  try { summary = descriptiveStatistics(parseNumberList(input)); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the data values."; }
  const result = summary ? `n = ${summary.count}\nMean: ${numberLabel(summary.mean)}\nMedian: ${numberLabel(summary.median)}\nMode: ${summary.modes.length ? summary.modes.map(numberLabel).join(", ") : "none"}\nPopulation variance: ${numberLabel(summary.variance)}\nPopulation standard deviation: ${numberLabel(summary.standardDeviation)}\nMin: ${numberLabel(summary.minimum)}\nQ1: ${numberLabel(summary.q1)}\nQ3: ${numberLabel(summary.q3)}\nMax: ${numberLabel(summary.maximum)}` : "—";
  const sorted = summary ? parseNumberList(input).sort((a,b)=>a-b) : [];
  const iqr = summary ? summary.q3-summary.q1 : 0;
  const lowerWhisker = summary ? sorted.find(value=>value>=summary!.q1-1.5*iqr) ?? summary.minimum : 0;
  const upperWhisker = summary ? [...sorted].reverse().find(value=>value<=summary!.q3+1.5*iqr) ?? summary.maximum : 0;
  const outliers = summary ? sorted.filter(value=>value<lowerWhisker||value>upperWhisker) : [];
  return <div className="utility-chemistry"><TextArea rows={2} label="Data values" value={input} onChange={setInput}/><Result>{result}</Result>{summary&&<figure className="utility-boxplot"><figcaption>Box-and-whisker plot · median-of-halves quartiles</figcaption><svg viewBox="0 0 600 130" role="img" aria-label={`Box plot: minimum ${numberLabel(summary.minimum)}, lower whisker ${numberLabel(lowerWhisker)}, first quartile ${numberLabel(summary.q1)}, median ${numberLabel(summary.median)}, third quartile ${numberLabel(summary.q3)}, upper whisker ${numberLabel(upperWhisker)}, maximum ${numberLabel(summary.maximum)}; ${outliers.length} outliers.`}>{(()=>{const min=Math.min(summary.minimum,...outliers),max=Math.max(summary.maximum,...outliers),span=max-min||1,x=(v:number)=>36+(v-min)/span*528;return <><path d={`M${x(lowerWhisker)} 65H${x(summary.q1)} M${x(summary.q3)} 65H${x(upperWhisker)} M${x(lowerWhisker)} 49V81 M${x(upperWhisker)} 49V81`} className="utility-boxplot-whisker"/><rect x={x(summary.q1)} y="40" width={Math.max(2,x(summary.q3)-x(summary.q1))} height="50" className="utility-boxplot-box"/><path d={`M${x(summary.median)} 40V90`} className="utility-boxplot-median"/>{outliers.map((value,index)=><circle key={`${value}-${index}`} cx={x(value)} cy={65+(index%3-1)*9} r="4" className="utility-boxplot-outlier"/>)}{[[summary.minimum,"Min"],[summary.q1,"Q1"],[summary.median,"Median"],[summary.q3,"Q3"],[summary.maximum,"Max"]].map(([v,label],i)=><g key={i}><path d={`M${x(v as number)} 94V99`} className="utility-boxplot-whisker"/><text x={x(v as number)} y="116" textAnchor="middle">{label} · {numberLabel(v as number)}</text></g>)}</>})()}</svg></figure>}<ErrorMessage>{error}</ErrorMessage><small>Values may be separated by commas, spaces, or semicolons. Variance is population variance; quartiles use the median-of-halves method. Points beyond 1.5×IQR are plotted as outliers.</small></div>;
}

type DistributionField = { key: string; label: string; initial: string };
const distributionFields: Record<DistributionKind, DistributionField[]> = {
  normal: [{ key: "mean", label: "Mean (μ)", initial: "0" }, { key: "sd", label: "Standard deviation (σ)", initial: "1" }, { key: "x", label: "Value (x)", initial: "1" }],
  binomial: [{ key: "n", label: "Number of trials (n)", initial: "10" }, { key: "p", label: "Success probability (p)", initial: "0.5" }, { key: "k", label: "Successes (k)", initial: "5" }],
  poisson: [{ key: "rate", label: "Rate (λ)", initial: "4" }, { key: "k", label: "Event count (k)", initial: "3" }],
  exponential: [{ key: "rate", label: "Rate (λ)", initial: "2" }, { key: "x", label: "Value (x)", initial: "0.5" }],
  uniform: [{ key: "minimum", label: "Minimum (a)", initial: "0" }, { key: "maximum", label: "Maximum (b)", initial: "1" }, { key: "x", label: "Value (x)", initial: "0.5" }],
};
const distributionLabels: Record<DistributionKind, string> = { normal: "Normal", binomial: "Binomial", poisson: "Poisson", exponential: "Exponential", uniform: "Uniform" };
export function ProbabilityDistributionUtility() {
  const [kind, setKind] = useState<DistributionKind>("normal"), [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(distributionFields.normal.map(field => [field.key, field.initial])));
  let metrics: ReturnType<typeof calculateDistribution> | null = null, error = "";
  try {
    const numeric = Object.fromEntries(distributionFields[kind].map(field => {
      const value = values[`${kind}:${field.key}`] ?? field.initial;
      if (!value.trim() || !Number.isFinite(Number(value))) throw new Error(`${field.label} must be a finite number.`);
      return [field.key, Number(value)];
    }));
    metrics = calculateDistribution(kind, numeric);
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check distribution parameters."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Distribution</span><select value={kind} onChange={event => { const next = event.target.value as DistributionKind; setKind(next); setValues(old => Object.fromEntries(distributionFields[next].map(field => [`${next}:${field.key}`, old[`${next}:${field.key}`] ?? field.initial]))); }}>{Object.entries(distributionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><div className="utility-chem-grid">{distributionFields[kind].map(field => <Field key={`${kind}:${field.key}`} label={field.label} value={values[`${kind}:${field.key}`] ?? field.initial} onChange={value => setValues(old => ({ ...old, [`${kind}:${field.key}`]: value }))}/>)}</div>{metrics && <div className="utility-chem-grid utility-math-values"><div className="utility-math-value"><span>{metrics.mainLabel}</span><output>{numberLabel(metrics.mainValue)}</output></div><div className="utility-math-value"><span>{metrics.secondaryLabel}</span><output>{numberLabel(metrics.secondaryValue)}</output></div><div className="utility-math-value"><span>Mean</span><output>{numberLabel(metrics.mean)}</output></div><div className="utility-math-value"><span>Variance</span><output>{numberLabel(metrics.variance)}</output></div></div>}<ErrorMessage>{error}</ErrorMessage><small>Normal, exponential, and uniform use continuous densities and cumulative probabilities. Binomial and Poisson report point and cumulative probabilities. Normal CDF uses a standard numerical approximation.</small></div>;
}
