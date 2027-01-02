import { linearRegression, parseDatasetCsv } from "../Tools/graphDataset";

export const MAX_CONVERSION_BYTES = 1_000_000;
const MAX_ROWS = 2_000;
const MAX_COLUMNS = 100;

function checkTextSize(text: string) {
  if (new TextEncoder().encode(text).length > MAX_CONVERSION_BYTES) throw new Error("Keep conversion input under 1 MB.");
}

export function calculateRoi(initialCost: number, finalValue: number) {
  if (![initialCost, finalValue].every(Number.isFinite) || initialCost <= 0 || finalValue < 0) throw new Error("Enter a positive initial cost and a nonnegative final value.");
  const profit = finalValue - initialCost;
  const percent = profit / initialCost * 100;
  if (![profit, percent].every(Number.isFinite)) throw new Error("The return is outside the supported numeric range.");
  return { profit, percent };
}

/** CAGR assumes one initial investment and one terminal value, with no interim cash flows. */
export function annualizedRoi(initialCost: number, finalValue: number, years: number) {
  if (![initialCost, finalValue, years].every(Number.isFinite) || initialCost <= 0 || finalValue < 0 || years <= 0 || years > 100) throw new Error("Enter a positive initial cost, a nonnegative final value, and a duration greater than 0 and at most 100 years.");
  // Avoid intermediate ratio overflow or underflow if the annualized result is finite.
  const relativeChange = (finalValue - initialCost) / initialCost;
  const logGrowth = relativeChange > -0.5 && relativeChange < 0.5
    ? Math.log1p(relativeChange) : Math.log(finalValue) - Math.log(initialCost);
  const percent = finalValue === 0 ? -100 : Math.expm1(logGrowth / years) * 100;
  if (!Number.isFinite(percent)) throw new Error("The annualized return is outside the supported range.");
  return percent;
}

export function adjustForInflation(amount: number, annualInflationPercent: number, years: number) {
  if (![amount, annualInflationPercent, years].every(Number.isFinite) || amount < 0 || annualInflationPercent <= -100 || annualInflationPercent > 1000 || years < 0 || years > 500) throw new Error("Use a nonnegative amount, an annual inflation rate above −100%, and a duration from 0 to 500 years.");
  const factor = (1 + annualInflationPercent / 100) ** years;
  const adjusted = amount * factor;
  if (!Number.isFinite(adjusted)) throw new Error("The adjusted amount exceeds the supported numeric range.");
  return { adjusted, factor };
}

export function purchasingPower(amount: number, annualInflationPercent: number, years: number) {
  const { adjusted, factor } = adjustForInflation(amount, annualInflationPercent, years);
  const futurePurchasingPower = amount / factor, purchasingPowerLossPercent = (1 - 1 / factor) * 100;
  if (!Number.isFinite(futurePurchasingPower) || !Number.isFinite(purchasingPowerLossPercent)) throw new Error("Purchasing power is outside the supported numeric range.");
  return { futureCost: adjusted, factor, futurePurchasingPower, purchasingPowerLossPercent };
}

/** RFC 4180-style CSV parser for ordinary tabular data, including escaped and multiline cells. */
export function parseCsv(text: string): string[][] {
  checkTextSize(text);
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false, closed = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else cell += char;
    } else if (char === '"' && !cell && !closed) quoted = true;
    else if (char === "," || char === "\n" || char === "\r") {
      row.push(cell); cell = "";
      if (char !== ",") {
        if (char === "\r" && source[i + 1] === "\n") i++;
        if (row.length > 1 || closed || row[0].length > 0) rows.push(row);
        row = [];
        if (rows.length > MAX_ROWS + 1) throw new Error(`CSV is limited to ${MAX_ROWS} data rows.`);
      }
      closed = false;
    } else {
      if (closed) throw new Error("Unexpected text after a quoted CSV cell.");
      if (char === '"') throw new Error("Unexpected quote in an unquoted CSV cell.");
      cell += char;
    }
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted cell.");
  row.push(cell);
  if (row.length > 1 || closed || row[0].length > 0) rows.push(row);
  if (!rows.length || rows.length > MAX_ROWS + 1) throw new Error(`Enter a CSV table with 1 to ${MAX_ROWS} data rows.`);
  const width = rows[0].length;
  if (!width || width > MAX_COLUMNS || rows.some(record => record.length !== width)) throw new Error(`CSV rows must have the same 1 to ${MAX_COLUMNS} columns.`);
  return rows;
}

export function csvToJson(text: string): string {
  const [header, ...records] = parseCsv(text);
  const names = header.map(value => value.trim());
  if (names.some(name => !name) || new Set(names).size !== names.length) throw new Error("CSV header names must be nonempty and unique.");
  if (!records.length) throw new Error("CSV needs a header and at least one data row.");
  return JSON.stringify(records.map(record => Object.fromEntries(names.map((name, index) => [name, record[index]]))), null, 2);
}

function csvCell(value: unknown): string {
  const text = value === null ? "" : typeof value === "string" ? value : JSON.stringify(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function jsonToCsv(text: string): string {
  checkTextSize(text);
  const value: unknown = JSON.parse(text, (_key, item: unknown) => {
    if (typeof item === "number" && !Number.isFinite(item)) throw new Error("JSON number exceeds the supported numeric range.");
    return item;
  });
  if (!Array.isArray(value) || !value.length || value.length > MAX_ROWS || value.some(row => !row || typeof row !== "object" || Array.isArray(row))) throw new Error(`JSON must be an array of 1 to ${MAX_ROWS} objects.`);
  const keys = Object.keys(value[0] as Record<string, unknown>);
  if (!keys.length || keys.length > MAX_COLUMNS || value.some(row =>
    Object.keys(row).length !== keys.length || keys.some(key => !Object.hasOwn(row, key))
  )) throw new Error("Every object must have the same 1 to 100 properties.");
  const csvRows = value.map(row => {
    const record = keys.map(key => csvCell((row as Record<string, unknown>)[key])).join(",");
    // A sole empty field needs quotes to distinguish it from a blank line.
    return record || '""';
  });
  return [keys.map(csvCell).join(","), ...csvRows].join("\r\n");
}

function seedNumber(seed: string): number {
  let value = 2166136261;
  for (let i = 0; i < seed.length; i++) value = Math.imul(value ^ seed.charCodeAt(i), 16777619);
  return value >>> 0;
}

/** Deterministic seeded pseudo-random generator; no network or platform randomness. */
export function generateDataset(
  seed: string,
  rows: number,
  distribution: "uniform" | "normal" | "integer",
  targetCorrelation?: number | null,
) {
  if (!seed.trim() || seed.length > 80 || !Number.isInteger(rows) || rows < 1 || rows > 1000) throw new Error("Enter a seed (1–80 characters) and a whole row count from 1 to 1,000.");
  if (targetCorrelation !== undefined && targetCorrelation !== null && (!Number.isFinite(targetCorrelation) || targetCorrelation < -1 || targetCorrelation > 1)) {
    throw new Error("Target correlation must be between -1 and 1.");
  }
  if (targetCorrelation != null && (rows < 2 || (rows === 2 && Math.abs(targetCorrelation) !== 1))) throw new Error("Correlation requires at least three rows (two only for r = ±1).");
  let state = seedNumber(seed);
  const random = () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sample = () => {
    if (distribution === "normal") { const a = Math.max(random(), Number.EPSILON), b = random(); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); }
    const uniform = random();
    return distribution === "integer" ? Math.floor(uniform * 101) : uniform;
  };
  if (targetCorrelation === undefined || targetCorrelation === null) {
    return Array.from({ length: rows }, (_, index) => ({ x: index + 1, y: sample() }));
  }
  const xs = Array.from({ length: rows }, sample);
  const zs = Array.from({ length: rows }, sample);
  if (rows < 2) return xs.map((x, index) => ({ x, y: zs[index]! }));

  const meanOf = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
  const xMean = meanOf(xs), zMean = meanOf(zs);
  const xCentered = xs.map(v => v - xMean);
  const zCentered = zs.map(v => v - zMean);
  const xNorm = Math.hypot(...xCentered);
  if (xNorm === 0) throw new Error("The seed produced constant x values; change the seed or row count.");
  const xUnit = xCentered.map(v => v / xNorm);
  const proj = zCentered.reduce((sum, v, i) => sum + v * xUnit[i]!, 0);
  const zPerp = zCentered.map((v, i) => v - proj * xUnit[i]!);
  const zPerpNorm = Math.hypot(...zPerp);
  const zNorm = Math.hypot(...zCentered) || xNorm;
  if (Math.abs(targetCorrelation) !== 1 && zPerpNorm <= Number.EPSILON * Math.max(zNorm, 1) * 16) throw new Error("The seed produced insufficient variation; change the seed or row count.");
  const zPerpUnit = zPerpNorm > 0 ? zPerp.map(v => v / zPerpNorm) : xUnit;
  const r = targetCorrelation;
  const orthogonalWeight = Math.sqrt(Math.max(0, 1 - r * r));
  return xs.map((x, i) => {
    const rawY = zMean + zNorm * (r * xUnit[i]! + orthogonalWeight * zPerpUnit[i]!);
    const y = distribution === "integer" ? Math.min(100, Math.max(0, Math.round(rawY))) : rawY;
    return { x, y };
  });
}

export function analyzeLinearData(csv: string) {
  const { xLabel, yLabel, rows } = parseDatasetCsv(csv);
  const points = rows.map(({ x, y }) => [Number(x), Number(y)] as [number, number]);
  const fit = linearRegression(points);
  if (!fit) throw new Error("Provide at least two points with different x values.");
  const meanX = points.reduce((sum, [x]) => sum + x / points.length, 0), meanY = points.reduce((sum, [, y]) => sum + y / points.length, 0);
  const covariance = points.reduce((sum, [x, y]) => sum + (x - meanX) * (y - meanY), 0);
  const spreadX = points.reduce((sum, [x]) => sum + (x - meanX) ** 2, 0), spreadY = points.reduce((sum, [, y]) => sum + (y - meanY) ** 2, 0);
  if (!(spreadY > 0)) throw new Error("Correlation is undefined when all y values are identical.");
  return { ...fit, correlation: Math.max(-1, Math.min(1, covariance / Math.sqrt(spreadX) / Math.sqrt(spreadY))), xLabel, yLabel, count: points.length };
}
