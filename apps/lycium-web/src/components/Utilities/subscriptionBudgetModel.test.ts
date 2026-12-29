import { describe, expect, it } from "vitest";
import { annualizedSubscriptionCost, auditSubscriptions } from "./subscriptionBudgetModel";

describe("subscription budget model", () => {
  it("annualizes billing cadences and computes cut savings and work hours", () => {
    expect(annualizedSubscriptionCost(10, "weekly")).toBe(520);
    expect(annualizedSubscriptionCost(15, "quarterly")).toBe(60);

    const res = auditSubscriptions(
      [
        { id: "1", name: "Keep", cost: 10, cadence: "monthly", keep: true },
        { id: "2", name: "Cut", cost: 20, cadence: "monthly", keep: false },
      ],
      { hourlyWage: 20, annualReturnPercent: 0, impulsePrice: 100 },
    );
    expect(res.totalAnnual).toBe(360);
    expect(res.cutAnnualSavings).toBe(240);
    expect(res.fiveYearInvestedCutSavings).toBeCloseTo(1200, 4);
    expect(res.workHoursPerYearTotal).toBeCloseTo(18, 4);
    expect(res.impulseHoursOfWork).toBeCloseTo(5, 4);
  });
  it("does not lose small cut costs when kept subscriptions dwarf them", () => {
    const res = auditSubscriptions([{id:"keep",name:"Keep",cost:1e16,cadence:"yearly",keep:true},{id:"cut",name:"Cut",cost:0.5,cadence:"yearly",keep:false}], {});
    expect(res.cutAnnualSavings).toBe(0.5);
  });
  it("keeps the five-year value accurate for tiny nonzero monthly returns", () => {
    const res = auditSubscriptions([{id:"1",name:"Cut",cost:20,cadence:"monthly",keep:false}], {annualReturnPercent:1e-15});
    expect(res.fiveYearInvestedCutSavings).toBeCloseTo(1200, 8);
  });
});
