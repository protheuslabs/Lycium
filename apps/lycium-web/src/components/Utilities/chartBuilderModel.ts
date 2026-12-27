import { parseCsv } from "./csvJsonModel";

export interface ChartPoint { label: string; value: number }
export function parseChartData(raw: string): { points: ChartPoint[]; error: string } {
  try {
    const rows = parseCsv(raw).filter(row => row.some(cell => cell.trim()));
    const start = rows[0]?.length === 2 && rows[0][0]?.trim().toLowerCase() === "label" && rows[0][1]?.trim().toLowerCase() === "value" ? 1 : 0;
    const points: ChartPoint[] = [];
    for (const [i, row] of rows.slice(start).entries()) {
      const label = row[0]?.trim(), input = row[1]?.trim(), value = Number(input);
      if (row.length !== 2 || !label || !input || !Number.isFinite(value)) {
        return { points: [], error: `Data row ${i + start + 1}: enter a label and a finite numeric value.` };
      }
      points.push({ label, value });
    }
    return { points, error: "" };
  } catch (error) { return { points: [], error: error instanceof Error ? error.message : "Invalid CSV." }; }
}
export function chartScale(points: readonly ChartPoint[]) {
  let magnitude = 1;
  for (const point of points) magnitude = Math.max(magnitude, Math.abs(point.value));
  let min = 0, max = 0;
  for (const point of points) { min = Math.min(min, point.value / magnitude); max = Math.max(max, point.value / magnitude); }
  if (min === max) max = 1;
  const y = (value: number) => 160 - (value / magnitude - min) / (max - min) * 120;
  return { y, zero: y(0) };
}
