import { describe, expect, it } from "vitest";
import { requiredFinalExamScore, requiredFutureGpa } from "./AcademicUtilityModel";
import { calculateIrr, calculateLoan, compoundBalance, unitsForTargetProfit } from "./FinanceUtilityModel";
import { convertUnits } from "./utilityModel";
import { decodeResistorBands, encodeResistorOhms } from "./engineeringUtilityModel";
import { convertScientificNotation, formatFraction, fractionOperation, parseFraction } from "./mathUtilityModel";

describe("calculator input and precision regressions", () => {
  it("keeps the full contribution stream when the positive rate is nearly zero", () => {
    expect(compoundBalance(1000, 100, 1e-14, 1, 12).balance).toBeCloseTo(2200, 9);
    const rate = 0.005;
    let reference = 1000;
    for (let month = 0; month < 12; month++) reference = reference * (1 + rate) + 100;
    expect(compoundBalance(1000, 100, 6, 1, 12).balance).toBeCloseTo(reference, 9);
  });

  it("returns a finite amortizing loan schedule near zero, without dropping the interest", () => {
    const term = calculateLoan(1200, 1e-14, 12);
    expect(term.monthlyPayment).toBeCloseTo(100, 9);
    expect(term.totalInterest).toBeGreaterThan(0);
    expect(term.totalPaid).toBeCloseTo(1200, 9);
    expect(term.schedule.every(row => row.balance >= 0 && Number.isFinite(row.payment))).toBe(true);
    expect(term.schedule.at(-1)?.balance).toBe(0);
  });

  it("shortens a loan when extra monthly payments are applied", () => {
    const base = calculateLoan(20000, 6, 60);
    const extra = calculateLoan(20000, 6, 60, 50);
    expect(base.payoffMonths).toBe(60);
    expect(extra.payoffMonths).toBeLessThan(60);
    expect(extra.totalInterest).toBeLessThan(base.totalInterest);
  });

  it("computes IRR for a simple investment cash-flow series", () => {
    expect(calculateIrr("-1000, 1100")).toBeCloseTo(10, 6);
  });

  it("raises break-even sales to cover a target profit", () => {
    expect(unitsForTargetProfit(10000, 12, 20, 4000).wholeUnits).toBe(1750);
  });

  it("encodes a round resistance into matching color bands", () => {
    const bands = encodeResistorOhms(1000, 4);
    expect(decodeResistorBands(bands).resistanceOhms).toBe(1000);
  });

  it("rejects temperatures below absolute zero", () => {
    expect(() => convertUnits(-500, "temperature", "°C", "K")).toThrow("absolute zero");
  });

  it("computes the future GPA needed to reach a target", () => {
    expect(requiredFutureGpa(3, 30, 3.5, 15, 4)).toBeCloseTo(4.5);
  });

  it("round-trips negative displayed fractions and pasted fraction slashes", () => {
    let value = { numerator: -7n, denominator: 4n };
    expect(parseFraction(formatFraction(value))).toEqual(value);
    expect(parseFraction("−1 3 ⁄ 4")).toEqual(value);
    expect(parseFraction("−7∕4")).toEqual(value);
    expect(() => parseFraction("−1⁄0")).toThrow("denominator cannot be zero");
  });

  it("keeps finite decimal fraction inputs exact rather than using binary floats", () => {
    expect(fractionOperation("0.1", ".20", "+")).toEqual({ numerator: 3n, denominator: 10n });
    expect(parseFraction("-.125")).toEqual({ numerator: -1n, denominator: 8n });
    expect(() => parseFraction("1.2.3")).toThrow();
  });

  it("normalizes exponent carries and supports subnormal numbers", () => {
    expect(convertScientificNotation("9.9999999996")).toMatchObject({ scientific: "1 × 10¹", coefficient: "1", exponent: 1 });
    expect(convertScientificNotation("999.99999996").engineering).toBe("1 × 10³");
    expect(convertScientificNotation("5e-324")).toMatchObject({ scientific: "4.940656458 × 10⁻³²⁴", exponent: -324 });
    expect(() => convertScientificNotation("1e-400")).toThrow("outside the supported numeric range");
  });

  it("reads formatted and textbook notation and rejects nondecimal literals", () => {
    const value = convertScientificNotation("−4.2 × 10⁻⁴");
    expect(value.standard).toBe("-0.00042");
    expect(convertScientificNotation(value.scientific)).toEqual(value);
    expect(convertScientificNotation("4.2 * 10^-4").standard).toBe("0.00042");
    expect(() => convertScientificNotation("0x10")).toThrow("decimal or scientific number");
  });

  it("distinguishes an exact perfect-exam boundary from an impossible goal", () => {
    expect(requiredFinalExamScore(92.9, 90, 71, 29)).toBe(100);
    expect(requiredFinalExamScore(92.9001, 90, 71, 29)).toBeGreaterThan(100);
    expect(requiredFinalExamScore(63.9, 90, 71, 29)).toBe(0);
  });
});
