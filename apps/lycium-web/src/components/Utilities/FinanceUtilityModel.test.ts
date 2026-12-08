import { describe, expect, it } from "vitest";
import { calculateBreakEven, calculateLoan, calculateMarginAndMarkup, calculateNpv, compoundBalance, requiredSellingPrice } from "./FinanceUtilityModel";
import { annualizedRoi, purchasingPower } from "./DataUtilityModel";

describe("finance improvement calculations", () => {
  it("annualizes a one-time investment and rejects invalid durations", () => {
    expect(annualizedRoi(1000, 1250, 3)).toBeCloseTo(7.7217, 3);
    expect(annualizedRoi(1000, 0, 2)).toBe(-100);
    expect(() => annualizedRoi(1000, 1250, 0)).toThrow("duration greater than 0");
  });
  it("compares future replacement cost and real purchasing power", () => {
    expect(purchasingPower(100, 3, 10).futureCost).toBeCloseTo(134.3916, 3);
    expect(purchasingPower(100, 3, 10).futurePurchasingPower).toBeCloseTo(74.409, 2);
    expect(purchasingPower(100, 0, 10).purchasingPowerLossPercent).toBe(0);
  });
});

describe("compound interest with end-of-period contributions", () => {
  it("projects compounding and contributions at zero and positive rates", () => {
    expect(compoundBalance(1000, 100, 0, 2, 12)).toEqual({ balance: 3400, contributions: 3400, periods: 24 });
    expect(compoundBalance(1000, 0, 10, 1, 1).balance).toBeCloseTo(1100);
    expect(compoundBalance(0, 100, 12, 1, 12).balance).toBeCloseTo(1268.25, 2);
  });
  it("validates duration, rates, and balances", () => {
    expect(() => compoundBalance(100, 0, 5, 1.5, 12)).toThrow("whole duration");
    expect(() => compoundBalance(-1, 0, 5, 1, 12)).toThrow("nonnegative");
  });
});

describe("fixed-rate loan", () => {
  it("calculates monthly payments and a fully amortizing schedule", () => {
    const loan = calculateLoan(1200, 0, 12);
    expect(loan.monthlyPayment).toBe(100);
    expect(loan.totalInterest).toBe(0);
    expect(loan.schedule).toHaveLength(12);
    expect(loan.schedule.at(-1)?.balance).toBe(0);
    expect(calculateLoan(20000, 6, 60).monthlyPayment).toBeCloseTo(386.66, 1);
  });
  it("rejects invalid terms", () => {
    expect(() => calculateLoan(0, 6, 60)).toThrow("positive principal");
    expect(() => calculateLoan(2000, 6, 1.5)).toThrow("whole term");
  });
});

describe("break-even and margin metrics", () => {
  it("calculates break-even units and rounds up sales needed", () => {
    expect(calculateBreakEven(10000, 12, 20)).toEqual({ units: 1250, wholeUnits: 1250, revenue: 25000 });
    expect(calculateBreakEven(1000, 4, 10).wholeUnits).toBe(167);
  });
  it("requires positive contribution margin", () => {
    expect(() => calculateBreakEven(100, 10, 10)).toThrow("selling price must exceed");
  });
  it("distinguishes margin from markup and handles undefined denominators", () => {
    expect(calculateMarginAndMarkup(125, 100)).toEqual({ profit: 25, marginPercent: 20, markupPercent: 25 });
    expect(calculateMarginAndMarkup(0, 0).marginPercent).toBeNull();
    expect(calculateMarginAndMarkup(100, 0).markupPercent).toBeNull();
    expect(requiredSellingPrice(100,20)).toEqual({price:125,profit:25});
    expect(requiredSellingPrice(0,50)).toEqual({price:0,profit:0});
    expect(()=>requiredSellingPrice(100,100)).toThrow("target margin");
  });
});

describe("net present value", () => {
  it("discounts ordered cash flows with the first at time zero", () => {
    expect(calculateNpv("-1000, 300, 400, 500", 8)).toBeCloseTo(17.63, 2);
    expect(calculateNpv("100,100", 0)).toBe(200);
  });
  it("rejects invalid cash flow sets and discount rates", () => {
    expect(() => calculateNpv("", 5)).toThrow("1 to 1,000");
    expect(() => calculateNpv("100,200", -100)).toThrow("greater than −100%");
  });
});
