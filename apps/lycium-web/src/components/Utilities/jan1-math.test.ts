import { describe, expect, it } from "vitest";
import { matrixDeterminant, matrixInverse, matrixMultiply, resizeAugmentedGrid, solveLinearSystem } from "./mathAnalysisUtilityModel";
import { analyzeSignificantFigures, convertScientificNotation, normalizeSignificantLiteral, roundSignificantFigures, significantFigureOperation } from "./mathUtilityModel";

describe("January math utility regressions", () => {
  it("keeps the augmented constant separate when resizing a system", () => {
    const initial = [["1", "1", "3"], ["2", "-1", "0"]];
    const enlarged = resizeAugmentedGrid(initial, 3);
    expect(enlarged).toEqual([["1", "1", "0", "3"], ["2", "-1", "0", "0"], ["0", "0", "1", "0"]]);
    expect(solveLinearSystem(enlarged.map(row => row.map(Number)))).toEqual({ kind: "unique", solution: [1,2,0] });
    expect(resizeAugmentedGrid(enlarged, 2)).toEqual(initial);
  });
  it("recognizes an exact contradiction regardless of constant magnitude", () => {
    expect(solveLinearSystem([[1, 0, 0], [0, 0, 1e-100]])).toEqual({ kind: "none" });
    expect(solveLinearSystem([[1, 0, 0], [0, 0, -1e-100]])).toEqual({ kind: "none" });
    expect(solveLinearSystem([[1, 0, 0], [0, 0, 0]])).toEqual({ kind: "infinite" });
  });
  it("computes determinant and inverse when rows have disparate scales", () => {
    const diagonal = [[1e13, 0], [0, 1]];
    expect(matrixDeterminant(diagonal)).toBe(1e13);
    expect(matrixInverse(diagonal)).toEqual([[1e-13, 0], [0, 1]]);
    const swapped = [[0, 1e13], [1, 0]];
    expect(matrixDeterminant(swapped)).toBe(-1e13);
    expect(matrixMultiply(swapped, matrixInverse(swapped))).toEqual([[1,0],[0,1]]);
    expect(matrixDeterminant([[1e13,2e13],[1,2]])).toBe(0);
    expect(() => matrixInverse([[1e13,2e13],[1,2]])).toThrow(/singular/);
  });
  it("normalizes grouped decimal literals for both digit analysis and arithmetic", () => {
    expect(analyzeSignificantFigures("−1,234.50").count).toBe(6);
    expect(roundSignificantFigures(Number(normalizeSignificantLiteral("1,234.50")),3)).toBe("1.23e+3");
    const first = "−1,234.50", second = "2.34";
    expect(significantFigureOperation(Number(normalizeSignificantLiteral(first)),Number(normalizeSignificantLiteral(second)), "+",first,second)).toBe("-1232.16");
    expect(() => analyzeSignificantFigures("1,2")).toThrow(/thousands separators/);
    expect(() => normalizeSignificantLiteral("1.2,34")).toThrow(/thousands separators/);
  });
  it("keeps all three notation formats independently available", () => {
    expect(convertScientificNotation("0.00042")).toMatchObject({ standard:"0.00042", scientific:"4.2 × 10⁻⁴", engineering:"420 × 10⁻⁶" });
  });
});
