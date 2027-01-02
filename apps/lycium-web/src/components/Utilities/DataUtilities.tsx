"use client";

import { useMemo, useState } from "react";
import { analyzeLinearData, annualizedRoi, calculateRoi, generateDataset, purchasingPower } from "./DataUtilityModel";
import { downloadText } from "../Flashcards/flashcardImport";
import { parseDatasetCsv } from "../Tools/graphDataset";
import { UtilityLineChart, UtilityScatterPlot } from "./UtilityLineChart";

function Field({ label, value, onChange, multiline = false, readOnly = false }: { label: string; value: string; onChange?: (value: string) => void; multiline?: boolean; readOnly?: boolean }) {
  return <label className="utility-chem-field"><span>{label}</span>{multiline ? <textarea value={value} readOnly={readOnly} onChange={event => onChange?.(event.target.value)} rows={6}/> : <input type="number" inputMode="decimal" value={value} onChange={event => onChange?.(event.target.value)}/>}</label>;
}
function Result({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function Alert({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function money(value: number) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value); }

export function RoiUtility() {
  const [cost, setCost] = useState("1000"), [value, setValue] = useState("1250"), [years,setYears]=useState("3"); let result = "—", detail = "", error = "";
  try {
    if (!cost.trim() || !value.trim()) throw new Error("Enter both the initial investment and final value.");
    const roi = calculateRoi(Number(cost), Number(value));
    result = `${roi.percent.toFixed(2)}% total ROI`;
    detail = `${money(Math.abs(roi.profit))} ${roi.profit < 0 ? "loss" : "gain"}`;
    if (years.trim()) detail += ` · ${annualizedRoi(Number(cost),Number(value),Number(years)).toFixed(2)}% annualized (CAGR)`;
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check investment values."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Initial investment ($)" value={cost} onChange={setCost}/><Field label="Final value ($)" value={value} onChange={setValue}/><Field label="Investment duration (years, optional)" value={years} onChange={setYears}/></div><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><Alert>{error}</Alert><small>Total ROI compares ending value to initial cost. CAGR expresses the equivalent compounded annual rate for one initial investment and one ending value; it excludes interim cash flows, taxes, fees, and risk.</small></div>;
}

export function InflationUtility() {
  const [amount, setAmount] = useState("100"), [rate, setRate] = useState("3"), [years, setYears] = useState("10"); let result = "—", detail = "", error = "";
  try { if (![amount, rate, years].every(field => field.trim())) throw new Error("Enter an amount, inflation rate, and duration."); const projection = purchasingPower(Number(amount), Number(rate), Number(years)); result = `${money(projection.futureCost)} future cost`; const change=Math.abs(projection.purchasingPowerLossPercent);detail = `${money(projection.futurePurchasingPower)} purchasing power in today’s dollars · ${change.toFixed(2)}% ${projection.purchasingPowerLossPercent<0?"more":"less"}`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check inflation inputs."; }
  const chart=(()=>{if(error)return null;const duration=Number(years),steps=Math.min(20,Math.max(1,Math.ceil(duration))),index=1+Number(rate)/100;return [{label:"Equivalent future cost",values:Array.from({length:steps+1},(_,i)=>Number(amount)*index**(duration*i/steps)),color:"#5b8def"},{label:"Purchasing power of fixed amount",values:Array.from({length:steps+1},(_,i)=>Number(amount)/index**(duration*i/steps)),color:"#64b69c"}];})();
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Amount today ($)" value={amount} onChange={setAmount}/><Field label="Annual inflation rate (%)" value={rate} onChange={setRate}/><Field label="Years" value={years} onChange={setYears}/></div><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><Alert>{error}</Alert>{chart&&<UtilityLineChart title="Price growth and purchasing power" xLabel="Years" yLabel="Dollars" series={chart}/>}<small>Assumes the entered annual inflation rate remains constant and compounds once per year; enter a decimal duration for part of a year. This is an illustration, not an inflation forecast.</small></div>;
}

export { CsvJsonUtility } from "./CsvJsonConverter";

function rowsToCsv(rows: Array<{ x: number; y: number }>) { return `x,y\r\n${rows.map(({ x, y }) => `${x},${y}`).join("\r\n")}`; }
export function RandomDatasetUtility() {
  const [seed, setSeed] = useState("lycium-demo"), [count, setCount] = useState("20"), [distribution, setDistribution] = useState<"uniform" | "normal" | "integer">("normal");
  const [useCorrelation, setUseCorrelation] = useState(false), [targetR, setTargetR] = useState("0.75");
  let rows: Array<{ x: number; y: number }> = [], error = "";
  try {
    const corr = useCorrelation ? (targetR.trim() === "" ? Number.NaN : Number(targetR)) : null;
    rows = generateDataset(seed, Number(count), distribution, corr);
  } catch (cause) { error = cause instanceof Error ? cause.message : "Check the dataset settings."; }
  const csv = useMemo(() => rowsToCsv(rows), [rows]);
  let sampleCorr: number | null = null;
  if (!error && useCorrelation && rows.length >= 2) {
    const mx = rows.reduce((s, p) => s + p.x, 0) / rows.length, my = rows.reduce((s, p) => s + p.y, 0) / rows.length;
    const num = rows.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
    const den = Math.hypot(...rows.map(p => p.x - mx)) * Math.hypot(...rows.map(p => p.y - my));
    if (den > 0) sampleCorr = num / den;
  }
  return <div className="utility-chemistry">
    <div className="utility-chem-grid">
      <label className="utility-chem-field"><span>Seed</span><input type="text" maxLength={80} value={seed} onChange={event => setSeed(event.target.value)}/></label>
      <Field label="Rows (1–1,000)" value={count} onChange={setCount}/>
      <label className="utility-chem-field"><span>Y distribution</span><select value={distribution} onChange={event => setDistribution(event.target.value as typeof distribution)}><option value="uniform">Uniform (0 to 1)</option><option value="normal">Normal (mean 0, standard deviation 1)</option><option value="integer">Integer (0 to 100)</option></select></label>
      <div className="utility-chem-field">
        <label className="utility-inline-check"><input type="checkbox" checked={useCorrelation} onChange={event => setUseCorrelation(event.target.checked)}/><span>Target correlation (r)</span></label>
        {useCorrelation && <input type="number" aria-label="Target correlation r (-1 to 1)" min="-1" max="1" step="0.05" value={targetR} onChange={event => setTargetR(event.target.value)}/>}
      </div>
    </div>
    <Result>{error ? "—" : `${rows.length} rows generated${sampleCorr !== null ? ` · r = ${sampleCorr.toFixed(3)}` : useCorrelation ? " · correlation undefined" : ""}`}</Result>
    <Alert>{error}</Alert>
    {!error && <>
      <p className="utility-finance-detail">Same seed and settings always produce the same x,y data{useCorrelation ? " with seeded x and transformed y; the selected distribution describes the input samples, not the transformed y bounds" : ""}.{useCorrelation && distribution === "integer" && " Integer rounding and clipping can change the achieved correlation."}</p>
      <UtilityScatterPlot title="Generated data" xLabel="x" yLabel="y" points={rows.map(({ x, y }) => [x, y])}/>
      <Field label="CSV preview (first 10 rows)" value={rowsToCsv(rows.slice(0, 10))} multiline readOnly/>
      <button type="button" className="utility-chem-action" onClick={() => downloadText(csv, "lycium-random-dataset.csv", "text/csv")}>Download CSV</button>
    </>}
    <small>Seeded pseudo-random demonstration data for testing charts and analysis; it is not cryptographically random.</small>
  </div>;
}

const samplePoints = "x,y\n1,2\n2,4\n3,5\n4,8";
export function CorrelationUtility() {
  const [csv, setCsv] = useState(samplePoints); let result: ReturnType<typeof analyzeLinearData> | null = null, error = "";
  try { result = analyzeLinearData(csv); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the numeric data."; }
  let points: Array<[number,number]> = []; if(result) { const parsed=parseDatasetCsv(csv); points=parsed.rows.map(row=>[Number(row.x),Number(row.y)]); }
  return <div className="utility-chemistry"><Field label="Paired numeric data (CSV with x,y columns)" value={csv} onChange={setCsv} multiline/><Alert>{error}</Alert>{result&&<><Result>{`r = ${result.correlation.toFixed(4)}`}</Result><div className="utility-data-results"><div><span>Linear model</span><strong>y = {result.slope.toFixed(4)}x {result.intercept < 0 ? "−" : "+"} {Math.abs(result.intercept).toFixed(4)}</strong></div><div><span>Coefficient of determination</span><strong>R² = {result.rSquared.toFixed(4)}</strong></div><div><span>Data points</span><strong>{result.count} · {result.xLabel} vs. {result.yLabel}</strong></div></div><UtilityScatterPlot title="Observed values and linear fit" xLabel={result.xLabel} yLabel={result.yLabel} points={points} slope={result.slope} intercept={result.intercept}/></>}<small>Pearson correlation and ordinary least-squares linear fit. Correlation does not establish causation; the fit is descriptive and does not validate model assumptions.</small></div>;
}
