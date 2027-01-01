import { describe, expect, it } from "vitest";
import { calculateBreakEven, calculateLoan, calculateMarginAndMarkup, calculateNpv, compoundBalance, discountedCashFlows, parseNpvCashFlows, requiredMarkupPrice, requiredSellingPrice } from "./FinanceUtilityModel";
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
    expect(calculateBreakEven(10000, 12, 20)).toEqual({ units: 1250, wholeUnits: 1250, wholeUnitRevenue: 25000, contributionPerUnit: 8 });
    const fractional = calculateBreakEven(1000, 4, 10);
    expect(fractional.units).toBeCloseTo(166.6667);
    expect(fractional).toMatchObject({ wholeUnits: 167, wholeUnitRevenue: 1670, contributionPerUnit: 6 });
    expect(calculateBreakEven(0, 0, 10)).toEqual({ units: 0, wholeUnits: 0, wholeUnitRevenue: 0, contributionPerUnit: 10 });
    expect(() => calculateBreakEven(Number.MAX_VALUE, 0, 1)).toThrow("outside the supported range");
  });
  it("does not add an extra sale at an exact whole-unit threshold in cents", () => {
    expect(calculateBreakEven(0.30, 0.20, 0.30)).toMatchObject({ units: 3, wholeUnits: 3, contributionPerUnit: 0.10 });
    expect(calculateBreakEven(0.31, 0.20, 0.30).wholeUnits).toBe(4);
    expect(calculateBreakEven(0.010, 0.001, 0.004).wholeUnits).toBe(4);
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

it("keeps cash flow period identity and rejects implicit blanks", () => {
  expect(parseNpvCashFlows("−1000; 300 400, 0")).toEqual([-1000, 300, 400, 0]);
  expect(calculateNpv("−1000; 300 400, 0", 0)).toBe(-300);
  expect(() => calculateNpv("-1000,,500", 10)).toThrow("every period");
  expect(() => parseNpvCashFlows("0x10, 500")).toThrow("decimal amounts");
});
it("keeps a zero-funded term at zero and reports out-of-range margins", () => {
  expect(compoundBalance(0, 0, 1000, 100, 365).balance).toBe(0);
  expect(() => calculateMarginAndMarkup(Number.MIN_VALUE, 1e307)).toThrow("outside the supported");
});

describe("January finance correctness", () => {
  it("distinguishes beginning from end-of-period contributions, including zero periods/rates", () => {
    expect(compoundBalance(1000, 100, 12, 1, 1, "end").balance).toBeCloseTo(1220);
    expect(compoundBalance(1000, 100, 12, 1, 1, "beginning").balance).toBeCloseTo(1232);
    expect(compoundBalance(1000, 100, 0, 1, 12, "beginning").balance).toBe(2200);
    expect(compoundBalance(1000, 100, 12, 0, 12, "beginning").balance).toBe(1000);
  });
  it("does not overstate sales for exact fractional-cent contributions", () => {
    expect(calculateBreakEven(0.001, 0.008, 0.009)).toMatchObject({ wholeUnits: 1, contributionPerUnit: 0.001 });
    expect(calculateBreakEven(0.0011, 0.008, 0.009).wholeUnits).toBe(2);
    expect(calculateBreakEven(1e-8, 8e-8, 9e-8).wholeUnits).toBe(1);
  });
  it("rounds margin target upward to a payable cent, even for a fractional cent", () => {
    const result = requiredSellingPrice(100, 30);
    expect(result.price).toBe(142.86);
    expect(calculateMarginAndMarkup(result.price, 100).marginPercent).toBeGreaterThanOrEqual(30);
    expect(calculateMarginAndMarkup(result.price - 0.01, 100).marginPercent).toBeLessThan(30);
    expect(requiredSellingPrice(100, 10).price).toBe(111.12);
    expect(calculateMarginAndMarkup(111.11, 100).marginPercent).toBeLessThan(10);
    expect(requiredSellingPrice(1.001, 0).price).toBe(1.01);
    expect(requiredSellingPrice(0.30, 0).price).toBe(0.30);
  });
  it("supports markup targets independently of margin, including above 100%", () => {
    expect(requiredMarkupPrice(100, 150)).toMatchObject({ price: 250, profit: 150 });
    expect(requiredMarkupPrice(1.01, 5).price).toBe(1.07);
    expect(requiredMarkupPrice(0.3, 0).price).toBe(0.3);
    expect(() => requiredMarkupPrice(0, 25)).toThrow("positive cost");
    expect(() => requiredMarkupPrice(100, -1)).toThrow("nonnegative");
  });
  it("returns period-by-period discounted values with the initial flow unchanged", () => {
    const values = discountedCashFlows("-1000, 550, 605", 10);
    expect(values[0]).toBe(-1000);
    expect(values[1]).toBeCloseTo(500);
    expect(values[2]).toBeCloseTo(500);
    expect(discountedCashFlows("-1000, 550, 605", 0)).toEqual([-1000, 550, 605]);
    expect(calculateNpv("-1000, 550, 605", 10)).toBeCloseTo(0);
  });
});
