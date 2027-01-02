import { describe, expect, it } from "vitest";
import { annualizedRoi, purchasingPower } from "./DataUtilityModel";
import { calculateLoan } from "./FinanceUtilityModel";
import { validateSubscriptionItems, auditSubscriptions } from "./subscriptionBudgetModel";

describe("January 2 business workflows", () => {
  it("annualizes finite ratios that would underflow in an intermediate division", () => {
    const roi = annualizedRoi(1e250, 1e-80, 100);
    expect(roi).toBeCloseTo((10 ** -3.3 - 1) * 100, 9);
    expect(roi).toBeGreaterThan(-100);
  });
  it("models half-year fixed-rate inflation and rejects negative durations", () => {
    const estimate = purchasingPower(100, 21, 0.5);
    expect(estimate.futureCost).toBeCloseTo(110, 8);
    expect(estimate.futurePurchasingPower).toBeCloseTo(100 / 1.1, 8);
    expect(() => purchasingPower(100, 21, -0.5)).toThrow();
  });
  it("applies extra principal, caps the final installment and stops at payoff", () => {
    const loan = calculateLoan(1200, 0, 12, 75);
    expect(loan.schedule).toHaveLength(7);
    expect(loan.schedule.at(-1)).toEqual({ payment: 150, principal: 150, interest: 0, balance: 0 });
    expect(loan.totalPaid).toBe(1200);
    expect(loan.totalInterest).toBe(0);
    const regular = calculateLoan(20000, 6, 60);
    const accelerated = calculateLoan(20000, 6, 60, 100);
    expect(accelerated.schedule.length).toBeLessThan(regular.schedule.length);
    expect(accelerated.totalInterest).toBeLessThan(regular.totalInterest);
    expect(accelerated.schedule.reduce((sum, row) => sum + row.principal, 0)).toBeCloseTo(20000, 5);
    expect(accelerated.schedule.at(-1)?.balance).toBe(0);
    expect(() => calculateLoan(1200, 0, 12, -1)).toThrow("nonnegative extra");
  });
  it("preserves valid subscriptions and rejects malformed storage rows and duplicate IDs", () => {
    const good = { id: "1", name: "Annual", cost: 120, cadence: "yearly", keep: true };
    const rows = validateSubscriptionItems([good, null, { ...good, cost: 1 }, { ...good, id: "bad", cost: "12" }, { ...good, id: "bad", cadence: "invalid" }, { ...good, id: "bad", keep: "false" }]);
    expect(rows).toEqual([good]);
    expect(auditSubscriptions(rows, {}).totalMonthly).toBe(10);
  });
});
