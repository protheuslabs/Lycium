import type { BooleanAnalysis } from "./booleanAlgebraModel";

export function karnaughMap(analysis: BooleanAnalysis) {
  const n = analysis.variables.length;
  if (n < 1 || n > 4) return null;
  const rowBits = n > 2 ? 2 : n === 1 ? 0 : 1;
  const colBits = n - rowBits;
  const gray = (bits: number) => Array.from({ length: 2 ** bits }, (_, i) =>
    bits ? (i ^ (i >> 1)).toString(2).padStart(bits, "0") : "");
  const rows = gray(rowBits), columns = gray(colBits);
  const byIndex = new Map(analysis.rows.map(row => [row.mintermIndex, row]));
  return {
    rowVariables: analysis.variables.slice(0, rowBits),
    columnVariables: analysis.variables.slice(rowBits),
    columns,
    rows: rows.map(label => ({
      label,
      cells: columns.map(column => byIndex.get(parseInt(label + column, 2))!)
    })),
  };
}
