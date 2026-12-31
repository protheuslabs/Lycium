"use client";

import { Fragment, useState } from "react";
import { buildDistributionChart, calculateDistribution, descriptiveStatistics, dotProduct, matrixAdd, matrixDeterminant, matrixInverse, matrixMultiply, matrixTranspose, normalizeVector, parseNumberList, solveLinearSystem, vectorAngleDegrees, vectorMagnitude, crossProduct } from "./mathAnalysisUtilityModel";
import type { DistributionChartData, DistributionKind, NumericMatrix, Vector3 } from "./mathAnalysisUtilityModel";
import "./utilityVisuals.css";

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="utility-chem-field"><span>{label}</span><input inputMode="decimal" value={value} onChange={event => onChange(event.target.value)}/></label>;
}
function TextArea({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return <label className="utility-chem-field"><span>{label}</span><textarea rows={rows} value={value} onChange={event => onChange(event.target.value)} spellCheck={false}/></label>;
}
function Result({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function numberLabel(value: number) { return Number.isFinite(value) ? String(Number(value.toPrecision(8))) : "Outside numeric range"; }

function resizeGrid(grid: string[][], rows: number, cols: number): string[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => grid[r]?.[c] ?? (r === c ? "1" : "0")),
  );
}

function parseGrid(grid: string[][]): NumericMatrix {
  return grid.map(row => row.map(cell => {
    if (!cell.trim()) throw new Error("Every matrix cell needs a value.");
    const number = Number(cell);
    if (!Number.isFinite(number)) throw new Error("Matrix cells must be finite numbers.");
    return number;
  }));
}

export function SimultaneousEquationUtility() {
  const [size, setSize] = useState(2);
  const [grid, setGrid] = useState<string[][]>([["1", "1", "3"], ["2", "-1", "0"]]);
  const updateSize = (nextSize: number) => {
    setSize(nextSize);
    setGrid(old => resizeGrid(old, nextSize, nextSize + 1));
  };
  let result = "—", error = "";
  try {
    const solution = solveLinearSystem(parseGrid(grid));
    result = solution.kind === "none" ? "No solution." : solution.kind === "infinite" ? "Infinitely many solutions." : solution.solution.map((value, index) => `x${index + 1} = ${numberLabel(value)}`).join("; ");
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the equation coefficients."; }
  return <div className="utility-chemistry">
    <div className="utility-matrix-section">
      <div className="utility-matrix-header">
        <span>System of equations</span>
        <label className="utility-matrix-dims">
          <span>Variables</span>
          <select aria-label="Number of variables" value={size} onChange={event => updateSize(Number(event.target.value))}>
            {[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} × {n}</option>)}
          </select>
        </label>
      </div>
      <div className="utility-system-grid">
        {grid.map((row, r) => <div key={r} className="utility-system-row">
          {row.slice(0, size).map((cell, c) => <Fragment key={c}>
            {c > 0 && <span>+</span>}
            <input aria-label={`Row ${r + 1} x${c + 1} coefficient`} inputMode="decimal" value={cell} onChange={event => setGrid(old => old.map((rowItem, ri) => ri === r ? rowItem.map((v, ci) => ci === c ? event.target.value : v) : rowItem))}/>
            <span>x<sub>{c + 1}</sub></span>
          </Fragment>)}
          <span>=</span>
          <input aria-label={`Row ${r + 1} constant`} inputMode="decimal" value={row[size] ?? "0"} onChange={event => setGrid(old => old.map((rowItem, ri) => ri === r ? rowItem.map((v, ci) => ci === size ? event.target.value : v) : rowItem))}/>
        </div>)}
      </div>
    </div>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    <small>Enter equation coefficients and right-hand constants directly into the grid (supports 2–6 variables).</small>
  </div>;
}

type MatrixMode = "add" | "subtract" | "multiply" | "transpose" | "determinant" | "inverse";
function MatrixGridEditor({ label, grid, onChange }: { label: string; grid: string[][]; onChange: (next: string[][]) => void }) {
  const rows = grid.length, cols = grid[0]?.length ?? 1;
  return <div className="utility-matrix-section">
    <div className="utility-matrix-header">
      <span>{label}</span>
      <div className="utility-matrix-dims">
        <select aria-label={`${label} rows`} value={rows} onChange={event => onChange(resizeGrid(grid, Number(event.target.value), cols))}>
          {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} rows</option>)}
        </select>
        <span>×</span>
        <select aria-label={`${label} columns`} value={cols} onChange={event => onChange(resizeGrid(grid, rows, Number(event.target.value)))}>
          {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} cols</option>)}
        </select>
      </div>
    </div>
    <div className="utility-matrix-grid-scroll">
      <div className="utility-matrix-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(52px, 1fr))` }}>
        {grid.map((row, r) => row.map((cell, c) => (
          <input key={`${r}-${c}`} aria-label={`${label} row ${r + 1} column ${c + 1}`} inputMode="decimal" value={cell} onChange={event => onChange(grid.map((rowItem, ri) => ri === r ? rowItem.map((v, ci) => ci === c ? event.target.value : v) : rowItem))}/>
        )))}
      </div>
    </div>
  </div>;
}

export function MatrixCalculatorUtility() {
  const [aGrid, setAGrid] = useState<string[][]>([["1", "2"], ["3", "4"]]);
  const [bGrid, setBGrid] = useState<string[][]>([["5", "6"], ["7", "8"]]);
  const [mode, setMode] = useState<MatrixMode>("multiply");
  let scalarResult: string | null = null, matrixResult: NumericMatrix | null = null, error = "";
  try {
    const a = parseGrid(aGrid);
    const value = mode === "transpose" ? matrixTranspose(a)
      : mode === "determinant" ? matrixDeterminant(a)
      : mode === "inverse" ? matrixInverse(a)
      : mode === "add" ? matrixAdd(a, parseGrid(bGrid))
      : mode === "subtract" ? matrixAdd(a, parseGrid(bGrid), true)
      : matrixMultiply(a, parseGrid(bGrid));
    if (typeof value === "number") scalarResult = numberLabel(value);
    else matrixResult = value;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check matrix entries and dimensions."; }
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Operation</span><select value={mode} onChange={event => setMode(event.target.value as MatrixMode)}><option value="add">Add</option><option value="subtract">Subtract</option><option value="multiply">Multiply</option><option value="transpose">Transpose A</option><option value="determinant">Determinant of A</option><option value="inverse">Inverse of A</option></select></label>
    <MatrixGridEditor label="Matrix A" grid={aGrid} onChange={setAGrid}/>
    {!["transpose", "determinant", "inverse"].includes(mode) && <MatrixGridEditor label="Matrix B" grid={bGrid} onChange={setBGrid}/>}
    <div className="utility-chem-result">
      <output aria-live="polite">
        {matrixResult ? (
          <span className="utility-matrix-output" style={{ gridTemplateColumns: `repeat(${matrixResult[0]?.length ?? 1}, minmax(2.4rem, auto))` }}>
            {matrixResult.flatMap((row, r) => row.map((cell, c) => <span key={`${r}-${c}`}>{numberLabel(cell)} </span>))}
          </span>
        ) : (scalarResult ?? "—")}
      </output>
    </div>
    <ErrorMessage>{error}</ErrorMessage>
    <small>Adjust matrix dimensions and edit spreadsheet cells directly. Supports matrices up to 6 × 6 in the grid.</small>
  </div>;
}

type VectorMode = "magnitude" | "normalize" | "dot" | "cross" | "angle";
function readVector(x: string, y: string, z: string): Vector3 {
  if (![x, y, z].every(value => value.trim() !== "" && Number.isFinite(Number(value)))) throw new Error("Vector components must be finite numbers.");
  return [Number(x), Number(y), Number(z)];
}
function projectVector([x, y, z]: Vector3): [number, number] {
  return [x - 0.45 * z, y - 0.35 * z];
}
function VectorArrow({ cx, cy, scale, vector, color, label }: { cx: number; cy: number; scale: number; vector: Vector3; color: string; label: string }) {
  const [px, py] = projectVector(vector);
  const x2 = cx + px * scale, y2 = cy - py * scale;
  const len = Math.hypot(x2 - cx, y2 - cy);
  if (len < 1) return <circle cx={cx} cy={cy} r="3.5" fill={color}/>;
  const ux = (x2 - cx) / len, uy = (y2 - cy) / len;
  const tip = `${x2},${y2} ${x2 - ux * 8 - uy * 4},${y2 - uy * 8 + ux * 4} ${x2 - ux * 8 + uy * 4},${y2 - uy * 8 - ux * 4}`;
  return <g>
    <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={color} strokeWidth="2.4" strokeLinecap="round"/>
    <polygon points={tip} fill={color}/>
    <text x={x2 + ux * 10} y={y2 + uy * 10} fill={color} fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="central">{label}</text>
  </g>;
}

export function VectorCalculatorUtility() {
  const [a, setA] = useState(["1", "0", "0"]), [b, setB] = useState(["0", "1", "0"]), [mode, setMode] = useState<VectorMode>("angle");
  let result = "—", error = "";
  let firstVec: Vector3 | null = null, secondVec: Vector3 | null = null, resultVec: Vector3 | null = null;
  let resultVecLabel = "";
  try {
    firstVec = readVector(...a as [string, string, string]);
    if (mode !== "magnitude" && mode !== "normalize") secondVec = readVector(...b as [string, string, string]);
    const value = mode === "magnitude" ? vectorMagnitude(firstVec)
      : mode === "normalize" ? (resultVec = normalizeVector(firstVec), resultVecLabel = "Â", resultVec.map(numberLabel).join(", "))
      : mode === "dot" ? dotProduct(firstVec, secondVec!)
      : mode === "cross" ? (resultVec = crossProduct(firstVec, secondVec!), resultVecLabel = "A×B", resultVec.map(numberLabel).join(", "))
      : vectorAngleDegrees(firstVec, secondVec!);
    result = typeof value === "number" ? `${numberLabel(value)}${mode === "angle" ? "°" : ""}` : value;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check vector components."; }
  const vectorsForScale = [firstVec, secondVec, resultVec].filter((v): v is Vector3 => Boolean(v));
  const projectedExtents = vectorsForScale.flatMap(v => projectVector(v).map(Math.abs));
  const maxExtent = Math.max(1, ...projectedExtents);
  const scale = 86 / maxExtent;
  const hasZ = vectorsForScale.some(v => v[2] !== 0);
  return <div className="utility-chemistry">
    <label className="utility-chem-field"><span>Operation</span><select value={mode} onChange={event => setMode(event.target.value as VectorMode)}><option value="magnitude">Magnitude of A</option><option value="normalize">Normalize A</option><option value="dot">Dot product A · B</option><option value="cross">Cross product A × B</option><option value="angle">Angle between A and B</option></select></label>
    <div className="utility-vector-grid"><fieldset><legend>Vector A</legend>{["x", "y", "z"].map((axis, index) => <Field key={axis} label={axis} value={a[index]!} onChange={value => setA(old => old.map((item, i) => i === index ? value : item))}/>)}</fieldset>{mode !== "magnitude" && mode !== "normalize" && <fieldset><legend>Vector B</legend>{["x", "y", "z"].map((axis, index) => <Field key={axis} label={axis} value={b[index]!} onChange={value => setB(old => old.map((item, i) => i === index ? value : item))}/>)}</fieldset>}</div>
    <Result>{result}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {firstVec && <figure className="utility-diagram-card">
      <figcaption>Coordinate diagram ({hasZ ? "3D oblique projection" : "x–y plane"})</figcaption>
      <svg viewBox="0 0 300 220" role="img" aria-label={`Coordinate diagram showing vector A (${firstVec.join(", ")})${secondVec ? `, vector B (${secondVec.join(", ")})` : ""}${resultVec ? `, and result ${resultVecLabel} (${resultVec.map(numberLabel).join(", ")})` : ""}.`}>
        <line x1="20" y1="110" x2="280" y2="110" className="utility-diagram-axis"/>
        <line x1="150" y1="12" x2="150" y2="208" className="utility-diagram-axis"/>
        {hasZ && <line x1="210" y1="63" x2="90" y2="157" className="utility-diagram-axis utility-diagram-axis-z"/>}
        <text x="276" y="102" className="utility-diagram-label">+x</text>
        <text x="158" y="20" className="utility-diagram-label">+y</text>
        {hasZ && <text x="86" y="166" className="utility-diagram-label">+z</text>}
        <VectorArrow cx={150} cy={110} scale={scale} vector={firstVec} color="#3b82f6" label="A"/>
        {secondVec && <VectorArrow cx={150} cy={110} scale={scale} vector={secondVec} color="#10b981" label="B"/>}
        {resultVec && <VectorArrow cx={150} cy={110} scale={scale} vector={resultVec} color="#f59e0b" label={resultVecLabel}/>}
      </svg>
    </figure>}
    <small>Vectors use three Cartesian components. Angles are reported in degrees.</small>
  </div>;
}

export function DescriptiveStatisticsUtility() {
  const [input, setInput] = useState("2, 4, 4, 4, 5, 5, 7, 9");
  const [spread, setSpread] = useState<"population" | "sample">("population");
  let summary: ReturnType<typeof descriptiveStatistics> | null = null, error = "";
  try { summary = descriptiveStatistics(parseNumberList(input)); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the data values."; }
  const result = summary ? `n = ${summary.count}\nMean: ${numberLabel(summary.mean)}\nMedian: ${numberLabel(summary.median)}\nMode: ${summary.modes.length ? summary.modes.map(numberLabel).join(", ") : "none"}\n${spread === "sample" ? "Sample" : "Population"} variance: ${numberLabel(spread === "sample" ? summary.sampleVariance : summary.variance)}\n${spread === "sample" ? "Sample" : "Population"} standard deviation: ${numberLabel(spread === "sample" ? summary.sampleStandardDeviation : summary.standardDeviation)}\nMin: ${numberLabel(summary.minimum)}\nQ1: ${numberLabel(summary.q1)}\nQ3: ${numberLabel(summary.q3)}\nMax: ${numberLabel(summary.maximum)}` : "—";
  const sorted = summary ? parseNumberList(input).sort((a,b)=>a-b) : [];
  const iqr = summary ? summary.q3-summary.q1 : 0;
  const lowerWhisker = summary ? sorted.find(value=>value>=summary!.q1-1.5*iqr) ?? summary.minimum : 0;
  const upperWhisker = summary ? [...sorted].reverse().find(value=>value<=summary!.q3+1.5*iqr) ?? summary.maximum : 0;
  const outliers = summary ? sorted.filter(value=>value<lowerWhisker||value>upperWhisker) : [];
  const histogram = summary ? (() => { const bins = Math.min(8, Math.max(3, Math.ceil(Math.sqrt(sorted.length)))); const min = summary.minimum, max = summary.maximum, span = max - min || 1; const counts = Array.from({ length: bins }, () => 0); for (const value of sorted) counts[Math.min(bins - 1, Math.floor((value - min) / span * bins))]! += 1; return counts.map((count, index) => ({ count, start: min + span * index / bins, end: min + span * (index + 1) / bins })); })() : [];
  return <div className="utility-chemistry"><TextArea rows={2} label="Data values" value={input} onChange={setInput}/><label className="utility-chem-field"><span>Variance and standard deviation</span><select value={spread} onChange={event => setSpread(event.target.value as typeof spread)}><option value="population">Population (divide by n)</option><option value="sample">Sample (divide by n − 1)</option></select></label><Result>{result}</Result>{histogram.length>0&&<figure className="utility-histogram"><figcaption>Histogram</figcaption><div className="utility-histogram-bars" role="img" aria-label={`Histogram with ${histogram.length} bins`}>{histogram.map(bin => <div key={`${bin.start}-${bin.end}`} title={`${numberLabel(bin.start)} to ${numberLabel(bin.end)}: ${bin.count}`}><i style={{ height: `${Math.max(8, bin.count / Math.max(...histogram.map(item => item.count)) * 100)}%` }}/><span>{bin.count}</span></div>)}</div></figure>}{summary&&<figure className="utility-boxplot"><figcaption>Box-and-whisker plot · median-of-halves quartiles</figcaption><svg viewBox="0 0 600 130" role="img" aria-label={`Box plot: minimum ${numberLabel(summary.minimum)}, lower whisker ${numberLabel(lowerWhisker)}, first quartile ${numberLabel(summary.q1)}, median ${numberLabel(summary.median)}, third quartile ${numberLabel(summary.q3)}, upper whisker ${numberLabel(upperWhisker)}, maximum ${numberLabel(summary.maximum)}; ${outliers.length} outliers.`}>{(()=>{const min=Math.min(summary.minimum,...outliers),max=Math.max(summary.maximum,...outliers),span=max-min||1,x=(v:number)=>36+(v-min)/span*528;return <><path d={`M${x(lowerWhisker)} 65H${x(summary.q1)} M${x(summary.q3)} 65H${x(upperWhisker)} M${x(lowerWhisker)} 49V81 M${x(upperWhisker)} 49V81`} className="utility-boxplot-whisker"/><rect x={x(summary.q1)} y="40" width={Math.max(2,x(summary.q3)-x(summary.q1))} height="50" className="utility-boxplot-box"/><path d={`M${x(summary.median)} 40V90`} className="utility-boxplot-median"/>{outliers.map((value,index)=><circle key={`${value}-${index}`} cx={x(value)} cy={65+(index%3-1)*9} r="4" className="utility-boxplot-outlier"/>)}{[[summary.minimum,"Min"],[summary.q1,"Q1"],[summary.median,"Median"],[summary.q3,"Q3"],[summary.maximum,"Max"]].map(([v,label],i)=><g key={i}><path d={`M${x(v as number)} 94V99`} className="utility-boxplot-whisker"/><text x={x(v as number)} y="116" textAnchor="middle">{label} · {numberLabel(v as number)}</text></g>)}</>})()}</svg></figure>}<ErrorMessage>{error}</ErrorMessage><small>Values may be separated by commas, spaces, or semicolons. Choose population or sample spread. Quartiles use the median-of-halves method. Points beyond 1.5×IQR are plotted as outliers.</small></div>;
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
function DistributionGraph({ kind, chart, cumulative }: { kind: DistributionKind; chart: DistributionChartData; cumulative: number }) {
  const padL = 34, padR = 16, padT = 16, padB = 28, w = 520, h = 180;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const spanX = chart.xMax - chart.xMin || 1;
  const sx = (x: number) => padL + ((x - chart.xMin) / spanX) * plotW;
  const sy = (y: number) => padT + plotH - (y / chart.yMax) * plotH;
  const baseY = padT + plotH;
  const cutoffX = Math.max(padL, Math.min(w - padR, sx(chart.cutoff)));
  const shadedContinuous = !chart.discrete ? chart.points.filter(p => p.shaded) : [];
  const linePath = !chart.discrete ? chart.points.map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ") : "";
  const areaPoints = shadedContinuous.length >= 2
    ? `${sx(shadedContinuous[0]!.x).toFixed(1)},${baseY} ${shadedContinuous.map(p => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ")} ${sx(shadedContinuous.at(-1)!.x).toFixed(1)},${baseY}`
    : "";
  const barWidth = chart.discrete ? Math.max(4, Math.min(28, plotW / Math.max(chart.points.length, 1) * 0.68)) : 0;

  return <figure className="utility-diagram-card">
    <figcaption>{distributionLabels[kind]} distribution · shaded P(X ≤ {numberLabel(chart.cutoff)}) = {numberLabel(cumulative)}</figcaption>
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${distributionLabels[kind]} probability distribution graph with shaded region for X less than or equal to ${numberLabel(chart.cutoff)}, cumulative probability ${numberLabel(cumulative)}.`}>
      <line x1={padL} y1={baseY} x2={w - padR} y2={baseY} className="utility-diagram-axis"/>
      <line x1={padL} y1={padT} x2={padL} y2={baseY} className="utility-diagram-axis"/>
      {chart.discrete ? chart.points.map(pt => {
        const bx = sx(pt.x) - barWidth / 2;
        const by = sy(pt.y);
        return <rect key={pt.x} x={bx} y={by} width={barWidth} height={Math.max(1, baseY - by)} rx="2" className={pt.highlight ? "utility-dist-bar is-highlight" : pt.shaded ? "utility-dist-bar is-shaded" : "utility-dist-bar"}/>;
      }) : <>
        {areaPoints && <polygon points={areaPoints} className="utility-dist-area"/>}
        <path d={linePath} fill="none" stroke="#3b82f6" strokeWidth="2.2"/>
        <line x1={cutoffX} y1={padT} x2={cutoffX} y2={baseY} stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="4 3"/>
      </>}
      <text x={padL} y={h - 8} className="utility-diagram-label">{numberLabel(chart.xMin + (chart.discrete ? 0.5 : 0))}</text>
      <text x={cutoffX} y={h - 8} textAnchor="middle" className="utility-diagram-label">{numberLabel(chart.cutoff)}</text>
      <text x={w - padR} y={h - 8} textAnchor="end" className="utility-diagram-label">{numberLabel(chart.xMax - (chart.discrete ? 0.5 : 0))}</text>
    </svg>
  </figure>;
}

export function ProbabilityDistributionUtility() {
  const [kind, setKind] = useState<DistributionKind>("normal"), [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(distributionFields.normal.map(field => [field.key, field.initial])));
  let metrics: ReturnType<typeof calculateDistribution> | null = null, chart: DistributionChartData | null = null, error = "";
  try {
    const numeric = Object.fromEntries(distributionFields[kind].map(field => {
      const value = values[`${kind}:${field.key}`] ?? field.initial;
      if (!value.trim() || !Number.isFinite(Number(value))) throw new Error(`${field.label} must be a finite number.`);
      return [field.key, Number(value)];
    }));
    metrics = calculateDistribution(kind, numeric);
    chart = buildDistributionChart(kind, numeric);
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check distribution parameters."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Distribution</span><select value={kind} onChange={event => { const next = event.target.value as DistributionKind; setKind(next); setValues(old => Object.fromEntries(distributionFields[next].map(field => [`${next}:${field.key}`, old[`${next}:${field.key}`] ?? field.initial]))); }}>{Object.entries(distributionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><div className="utility-chem-grid">{distributionFields[kind].map(field => <Field key={`${kind}:${field.key}`} label={field.label} value={values[`${kind}:${field.key}`] ?? field.initial} onChange={value => setValues(old => ({ ...old, [`${kind}:${field.key}`]: value }))}/>)}</div>{metrics && <div className="utility-chem-grid utility-math-values"><div className="utility-math-value"><span>{metrics.mainLabel}</span><output>{numberLabel(metrics.mainValue)}</output></div><div className="utility-math-value"><span>{metrics.secondaryLabel}</span><output>{numberLabel(metrics.secondaryValue)}</output></div><div className="utility-math-value"><span>Mean</span><output>{numberLabel(metrics.mean)}</output></div><div className="utility-math-value"><span>Variance</span><output>{numberLabel(metrics.variance)}</output></div></div>}{metrics && chart && <DistributionGraph kind={kind} chart={chart} cumulative={metrics.secondaryValue}/>}<ErrorMessage>{error}</ErrorMessage><small>Normal, exponential, and uniform use continuous densities and cumulative probabilities. Binomial and Poisson report point and cumulative probabilities. Normal CDF uses a standard numerical approximation.</small></div>;
}
