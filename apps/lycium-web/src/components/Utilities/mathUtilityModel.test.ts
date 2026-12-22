import { describe, expect, it } from "vitest";
import { analyzeSignificantFigures, convertScientificNotation, countSignificantFigures, formatFraction, fractionDecimal, fractionOperation, parseFraction, percentageChange, percentageOf, reversePercentage, roundSignificantFigures, significantFigureOperation, simplifyFraction, solveQuadratic } from "./mathUtilityModel";

describe("fraction calculator", () => {
  it("parses, simplifies, and formats integers, fractions, and mixed values", () => {
    expect(formatFraction(parseFraction("-1 1/2"))).toBe("−1 1/2");
    expect(formatFraction(simplifyFraction(6n, 8n))).toBe("3/4");
    expect(formatFraction(parseFraction("-6/-8"))).toBe("3/4");
  });
  it("performs exact operations and provides a decimal", () => {
    const sum = fractionOperation("1 1/2", "3/4", "+");
    expect(formatFraction(sum)).toBe("2 1/4");
    expect(fractionDecimal(sum)).toBe("2.25");
    expect(formatFraction(fractionOperation("2/3", "3/4", "×"))).toBe("1/2");
    expect(formatFraction(fractionOperation("1/2", "3/4", "÷"))).toBe("2/3");
  });
  it("rejects malformed fractions and division by zero", () => {
    expect(() => parseFraction("1/0")).toThrow();
    expect(() => parseFraction("1 4/3")).toThrow();
    expect(() => fractionOperation("1", "0", "÷")).toThrow();
  });
});

describe("percentage calculator", () => {
  it("calculates percent-of, signed change, and reverse percentages", () => {
    expect(percentageOf(80, 15)).toBe(12);
    expect(percentageChange(80, 100)).toBe(25);
    expect(percentageChange(100, 80)).toBe(-20);
    expect(reversePercentage(12, 15)).toBe(80);
  });
  it("rejects undefined percentage change and zero reverse rate", () => {
    expect(() => percentageChange(0, 4)).toThrow();
    expect(() => reversePercentage(4, 0)).toThrow("cannot produce a nonzero part");
    expect(() => reversePercentage(0, 0)).toThrow("no unique original value");
    expect(reversePercentage(0, 12)).toBe(0);
  });
});

describe("scientific notation converter", () => {
  it("formats scientific and engineering notation", () => {
    expect(convertScientificNotation("0.00042")).toMatchObject({ scientific: "4.2 × 10⁻⁴", engineering: "420 × 10⁻⁶" });
    expect(convertScientificNotation("12000").engineering).toBe("12 × 10³");
    expect(convertScientificNotation("0").scientific).toBe("0 × 10⁰");
  });
  it("rejects invalid and non-finite numbers", () => {
    expect(() => convertScientificNotation("word")).toThrow();
    expect(() => convertScientificNotation("1e9999")).toThrow();
  });
});

describe("significant figures", () => {
  it("counts leading and trailing zeros according to decimal notation", () => {
    expect(countSignificantFigures("0.00340")).toBe(3);
    expect(countSignificantFigures("1200")).toBe(2);
    expect(countSignificantFigures("1.200e3")).toBe(4);
    expect(countSignificantFigures("0.00")).toBe(2);
  });
  it("classifies significant, leading, and ambiguous trailing digits", () => {
    const leading = analyzeSignificantFigures("0.00340");
    expect(leading.count).toBe(3);
    expect(leading.ambiguousTrailingZeros).toBe(false);
    expect(leading.tokens.filter(t => t.kind === "significant").map(t => t.char).join("")).toBe("340");
    expect(leading.tokens.filter(t => t.kind === "nonsignificant").map(t => t.char).join("")).toBe("000");

    const whole = analyzeSignificantFigures("1200");
    expect(whole.count).toBe(2);
    expect(whole.ambiguousTrailingZeros).toBe(true);
    expect(whole.tokens.filter(t => t.kind === "ambiguous")).toHaveLength(2);
  });

  it("rounds and applies operation-specific precision", () => {
    expect(roundSignificantFigures(1.2345, 3)).toBe("1.23");
    expect(significantFigureOperation(1.2, 3.45, "+", "1.2", "3.45")).toBe("4.7");
    expect(significantFigureOperation(2.5, 3, "×", "2.5", "3.0")).toBe("7.5");
  });
  it("rejects invalid rounding precision and divide by zero", () => {
    expect(() => roundSignificantFigures(1, 0)).toThrow();
    expect(() => significantFigureOperation(1, 0, "÷", "1", "0")).toThrow();
  });
});

describe("quadratic equation solver", () => {
  it("finds two real roots and a repeated root", () => {
    expect(solveQuadratic(1, -5, 6).roots.map(root => root.real)).toEqual([2, 3]);
    expect(solveQuadratic(1, 2, 1)).toMatchObject({ kind: "repeated", roots: [{ real: -1, imaginary: 0 }] });
  });
  it("returns complex roots and handles linear and degenerate cases", () => {
    expect(solveQuadratic(1, 0, 1)).toMatchObject({ kind: "complex", roots: [{ real: 0, imaginary: 1 }, { real: 0, imaginary: -1 }] });
    expect(solveQuadratic(0, 2, -4)).toMatchObject({ kind: "linear", roots: [{ real: 2 }] });
    expect(solveQuadratic(0, 0, 0).kind).toBe("all");
    expect(solveQuadratic(0, 0, 1).kind).toBe("none");
  });
  it("rejects non-finite inputs", () => {
    expect(() => solveQuadratic(Number.NaN, 0, 1)).toThrow();
  });
});

it("ignores surrounding whitespace in significant-figure addition", () => {
  expect(significantFigureOperation(1.2, 2.34, "+", " 1.2 ", "2.34")).toBe("3.5");
});

it("accepts pasted typographic fractions and handles percentage bounds and signed ties", () => {
  expect(formatFraction(parseFraction("−1½"))).toBe("−1 1/2");
  expect(fractionDecimal(fractionOperation("¼", "½", "+"))).toBe("0.75");
  expect(() => parseFraction("1½2")).toThrow();
  expect(percentageOf(1e307, 100)).toBe(1e307);
  expect(reversePercentage(1e307, 100)).toBe(1e307);
  expect(significantFigureOperation(-120, -5, "+", "-1.2e2", "-5")).toBe("-130");
});
