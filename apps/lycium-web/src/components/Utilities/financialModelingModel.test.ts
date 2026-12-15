import { describe, expect, it } from "vitest";
import { createFinancialModel, financialProjectionCsv, projectScenario, scenarioSummary, validateFinancialModel } from "./financialModelingModel";

describe("financial modeling projections", () => {
  it("projects multiple revenue streams, expenses, capex, and financing month by month", () => {
    const model = createFinancialModel();
    model.horizonMonths = 2;
    model.revenueStreams.push({ id: "r2", name: "Services", monthOneRevenue: 1000, growthPct: 0, variableCostPct: 10 });
    model.capitalExpenses = [{ id: "cap", name: "Equipment", amount: 500, month: 1 }];
    model.financing = [{ id: "loan", name: "Loan", amount: 10000, month: 2 }];
    const rows = projectScenario(model, model.scenarios[0]!);
    expect(rows[0]).toMatchObject({ revenue: 9000, variableCosts: 1700, operatingExpenses: 4500, personnel: 6000, capitalExpenses: 500, netOperating: -3200, endingCash: 46300 });
    expect(rows[1]?.financing).toBe(10000);
    expect(rows[1]?.endingCash).toBeCloseTo(53311);
  });

  it("compares assumptions without changing the canonical model", () => {
    const model = createFinancialModel();
    const base = projectScenario(model, model.scenarios[0]!);
    const optimistic = projectScenario(model, model.scenarios[1]!);
    expect(optimistic.at(-1)!.endingCash).toBeGreaterThan(base.at(-1)!.endingCash);
    expect(scenarioSummary(base).breakEvenMonth).toBeNull();
  });

  it("rejects malformed horizons, currency, duplicate assumption IDs, and negative multipliers", () => {
    const model = createFinancialModel();
    expect(() => validateFinancialModel({ ...model, horizonMonths: 100 })).toThrow(/1–36 months/);
    expect(() => validateFinancialModel({ ...model, currency: "US" })).toThrow(/currency/);
    expect(() => validateFinancialModel({ ...model, scenarios: [{ ...model.scenarios[0]!, revenueMultiplier: -1 }] })).toThrow(/nonnegative/);
    expect(() => validateFinancialModel({ ...model, operatingExpenses: [{ ...model.operatingExpenses[0]!, id: model.revenueStreams[0]!.id }] })).toThrow(/unique ID/);
  });

  it("exports deterministic scenario rows as safely escaped CSV", () => {
    const model = createFinancialModel();
    model.horizonMonths = 1;
    const rows = projectScenario(model, model.scenarios[0]!);
    const csv = financialProjectionCsv([{ scenario: '=HYPERLINK("https://example.test")', rows }]);
    expect(csv.split("\r\n")).toHaveLength(2);
    expect(csv).toContain("'=HYPERLINK(\"\"https://example.test\"\")");
    expect(csv.split("\r\n")[0]).toContain("Ending cash");
  });
});
