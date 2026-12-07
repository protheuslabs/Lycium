"use client";

import { useMemo, useState } from "react";
import { analyzeLinearData, adjustForInflation, calculateRoi, csvToJson, generateDataset, jsonToCsv } from "./DataUtilityModel";
import { downloadText } from "../Flashcards/flashcardImport";

function Field({ label, value, onChange, multiline = false, readOnly = false }: { label: string; value: string; onChange?: (value: string) => void; multiline?: boolean; readOnly?: boolean }) {
  return <label className="utility-chem-field"><span>{label}</span>{multiline ? <textarea value={value} readOnly={readOnly} onChange={event => onChange?.(event.target.value)} rows={6}/> : <input type="number" inputMode="decimal" value={value} onChange={event => onChange?.(event.target.value)}/>}</label>;
}
function Result({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function Alert({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }
function money(value: number) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value); }

export function RoiUtility() {
  const [cost, setCost] = useState("1000"), [value, setValue] = useState("1250"); let result = "—", detail = "", error = "";
  try { const roi = calculateRoi(Number(cost), Number(value)); result = `${roi.percent.toFixed(2)}% ROI`; detail = `${money(roi.profit)} gain relative to initial cost`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check investment values."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Initial investment ($)" value={cost} onChange={setCost}/><Field label="Final value ($)" value={value} onChange={setValue}/></div><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><Alert>{error}</Alert><small>ROI = (final value − initial investment) ÷ initial investment. This simple return excludes timing, taxes, fees, and risk.</small></div>;
}

export function InflationUtility() {
  const [amount, setAmount] = useState("100"), [rate, setRate] = useState("3"), [years, setYears] = useState("10"); let result = "—", detail = "", error = "";
  try { const projection = adjustForInflation(Number(amount), Number(rate), Number(years)); result = money(projection.adjusted); detail = `${projection.factor.toFixed(4)}× price-level factor · ${money(projection.adjusted - Number(amount))} additional cost`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check inflation inputs."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Amount today ($)" value={amount} onChange={setAmount}/><Field label="Annual inflation rate (%)" value={rate} onChange={setRate}/><Field label="Years" value={years} onChange={setYears}/></div><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><Alert>{error}</Alert><small>Projects the future cost of today’s amount using only the rate you supply; it is not a forecast of actual inflation.</small></div>;
}

const sampleCsv = 'name,score,note\nAda,95,"Uses commas, carefully"\nLin,88,"Said ""great work"""';
const sampleJson = JSON.stringify([{ name: "Ada", score: "95", note: "Uses commas, carefully" }, { name: "Lin", score: "88", note: 'Said "great work"' }], null, 2);
export function CsvJsonUtility() {
  const [direction, setDirection] = useState<"csv-json" | "json-csv">("csv-json"), [input, setInput] = useState(sampleCsv), [copied, setCopied] = useState(false); let output = "", error = "";
  try { output = direction === "csv-json" ? csvToJson(input) : jsonToCsv(input); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the input format."; }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Conversion direction</span><select value={direction} onChange={event => { setDirection(event.target.value as typeof direction); setInput(event.target.value === "csv-json" ? sampleCsv : sampleJson); setCopied(false); }}><option value="csv-json">CSV to JSON</option><option value="json-csv">JSON to CSV</option></select></label><Field label={direction === "csv-json" ? "CSV input (first row contains unique headers)" : "JSON input (array of objects)"} value={input} onChange={value => { setInput(value); setCopied(false); }} multiline/><Alert>{error}</Alert><Field label={direction === "csv-json" ? "JSON output" : "CSV output"} value={output} multiline readOnly/><div className="utility-data-actions"><button type="button" className="utility-chem-action" disabled={!output || !!error} onClick={() => void navigator.clipboard.writeText(output).then(() => setCopied(true)).catch(() => setCopied(false))}>{copied ? "Copied" : "Copy result"}</button><small>Quotes, commas, escaped quotes, and multiline CSV cells are supported. Input is processed locally, limited to 1 MB, 2,000 rows, and 100 columns.</small></div></div>;
}

function rowsToCsv(rows: Array<{ x: number; y: number }>) { return `x,y\r\n${rows.map(({ x, y }) => `${x},${y}`).join("\r\n")}`; }
export function RandomDatasetUtility() {
  const [seed, setSeed] = useState("lycium-demo"), [count, setCount] = useState("20"), [distribution, setDistribution] = useState<"uniform" | "normal" | "integer">("normal");
  let rows: Array<{ x: number; y: number }> = [], error = "";
  try { rows = generateDataset(seed, Number(count), distribution); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the dataset settings."; }
  const csv = useMemo(() => rowsToCsv(rows), [rows]);
  return <div className="utility-chemistry"><div className="utility-chem-grid"><label className="utility-chem-field"><span>Seed</span><input type="text" maxLength={80} value={seed} onChange={event => setSeed(event.target.value)}/></label><Field label="Rows (1–1,000)" value={count} onChange={setCount}/><label className="utility-chem-field"><span>Y distribution</span><select value={distribution} onChange={event => setDistribution(event.target.value as typeof distribution)}><option value="uniform">Uniform (0 to 1)</option><option value="normal">Normal (mean 0, standard deviation 1)</option><option value="integer">Integer (0 to 100)</option></select></label></div><Result>{error ? "—" : `${rows.length} rows generated`}</Result><Alert>{error}</Alert>{!error&&<><p className="utility-finance-detail">Same seed and settings always produce the same x,y data.</p><Field label="CSV preview (first 10 rows)" value={rowsToCsv(rows.slice(0,10))} multiline readOnly/><button type="button" className="utility-chem-action" onClick={() => downloadText(csv, "lycium-random-dataset.csv", "text/csv")}>Download CSV</button></>}<small>Seeded pseudo-random demonstration data for testing charts and analysis; it is not cryptographically random.</small></div>;
}

const samplePoints = "x,y\n1,2\n2,4\n3,5\n4,8";
export function CorrelationUtility() {
  const [csv, setCsv] = useState(samplePoints); let result: ReturnType<typeof analyzeLinearData> | null = null, error = "";
  try { result = analyzeLinearData(csv); } catch (cause) { error = cause instanceof Error ? cause.message : "Check the numeric data."; }
  return <div className="utility-chemistry"><Field label="Paired numeric data (CSV with x,y columns)" value={csv} onChange={setCsv} multiline/><Alert>{error}</Alert>{result&&<><Result>{`r = ${result.correlation.toFixed(4)}`}</Result><div className="utility-data-results"><div><span>Linear model</span><strong>y = {result.slope.toFixed(4)}x {result.intercept < 0 ? "−" : "+"} {Math.abs(result.intercept).toFixed(4)}</strong></div><div><span>Coefficient of determination</span><strong>R² = {result.rSquared.toFixed(4)}</strong></div><div><span>Data points</span><strong>{result.count} · {result.xLabel} vs. {result.yLabel}</strong></div></div></>}<small>Pearson correlation and ordinary least-squares linear fit. Correlation does not establish causation; the fit is descriptive and does not validate model assumptions.</small></div>;
}
