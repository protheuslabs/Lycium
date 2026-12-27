import { describe, expect, it } from "vitest";
import { calculateAcquisition } from "./pricingSimulatorModel";
import { scenarioRisk } from "./scenarioPlannerModel";
import { budgetTotals, proposalTotal, usdCents } from "./businessAmounts";
import { createFinancialModel, projectScenario } from "./financialModelingModel";
describe("business workflows", () => {
  it("estimates payback and lifetime gross profit/CAC, without inventing a zero denominator", () => {
    expect(calculateAcquisition("19", "3", "4", "80")).toEqual({ payback: 5, ratio: 5 });
    expect(calculateAcquisition("19", "3", "0", "0")).toEqual({ payback: 0, ratio: null });
    expect(calculateAcquisition("3", "5", "4", "80")?.payback).toBeNull();
    expect(calculateAcquisition("19", "3", "4", "")).toBeNull();
  });
  it("uses possible outcomes and normalized weights for loss risk", () => {
    expect(scenarioRisk([{ probability: 0, outcome: -1000 },{ probability: 20, outcome: -20 },{ probability: 60, outcome: 100 }])).toEqual({ minimum: -20, maximum: 100, lossProbability: 25 });
  });
  it("reconciles displayed quote line quantities and rejects fractional cents", () => {
    expect(proposalTotal([{ amount: "0.10", quantity: "3" }, { amount: "0.20", quantity: "1" }])).toBe(0.5);
    expect(proposalTotal([{ amount: "0.001", quantity: "1" }])).toBeNull();
    expect(proposalTotal([{ amount: "0.10", quantity: "1.5" }])).toBeNull();
  });
  it("computes exact budget cents and distinguishes blank from zero", () => {
    expect(budgetTotals("0.60", "0.10", [0.1, 0.2])).toEqual({ spent: 0.3, available: 0.5, remaining: 0.2 });
    expect(budgetTotals("", "0", [])).toBeNull();
    expect(usdCents("0")).toBe(0);
  });
  it("applies capital adjustment and reconciles net cash flow", () => {
    const model = createFinancialModel();
    const base = projectScenario(model, model.scenarios[0])[0];
    const changed = projectScenario(model, { ...model.scenarios[0], capitalMultiplier: 2 })[0];
    expect(changed.capitalExpenses).toBe(base.capitalExpenses * 2);
    expect(changed.netCashFlow).toBe(base.netCashFlow - base.capitalExpenses);
    expect(changed.endingCash).toBe(model.initialCash + changed.netCashFlow);
  });
});
