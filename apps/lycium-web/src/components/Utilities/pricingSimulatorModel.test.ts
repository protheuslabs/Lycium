import { describe, expect, it } from "vitest";
import { calculatePricing } from "./pricingSimulatorModel";

describe("pricing projections", () => {
  it("uses gross profit per customer for lifetime value", () => {
    expect(calculatePricing("19", "3", "250", "4")).toMatchObject({ mrr: 4750, profit: 4000, ltv: 400, retained: 240, nextRevenue: 4560 });
  });
  it("does not invent a lifetime estimate at zero churn", () => {
    expect(calculatePricing("19", "3", "250", "0")?.ltv).toBeNull();
    expect(calculatePricing("0", "3", "0", "100")?.margin).toBeNull();
  });
  it("rejects incomplete, non-finite and out-of-range inputs", () => {
    for (const inputs of [["", "3", "2", "4"], ["Infinity", "3", "2", "4"], ["1e308", "3", "20", "4"], ["1", "0", "1.5", "4"], ["1", "0", "1", "101"]]) {
      expect(calculatePricing(inputs[0]!, inputs[1]!, inputs[2]!, inputs[3]!)).toBeNull();
    }
  });
});
