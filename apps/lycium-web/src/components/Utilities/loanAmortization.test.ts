import { expect, it } from "vitest";
import { amortizeLoan } from "./loanAmortization";
import { createFinancialModel, projectScenario, validateFinancialModel } from "./financialModelingModel";
const loan = { id: "loan", name: "Loan", principal: 1200, annualRate: 0, months: 12, startMonth: 1 };
it("amortizes zero-interest and interest-bearing loans", () => {
  expect(amortizeLoan(loan)[0]).toMatchObject({ month: 2, payment: 100, balance: 1100 });
  const rows = amortizeLoan({ ...loan, annualRate: 6 });
  expect(rows.at(-1)!.balance).toBe(0);
  expect(rows.reduce((sum, row) => sum + row.principal, 0)).toBeCloseTo(1200);
  expect(rows[0]!.interest).toBeCloseTo(6);
  expect(amortizeLoan({ ...loan, months: 0 })).toEqual([]);
});
it("includes loan funding and repayments in projected cash", () => {
  const model = createFinancialModel();
  model.loans = [loan];
  validateFinancialModel(model);
  const rows = projectScenario(model, model.scenarios[0]!);
  expect(rows[0]!.financing).toBe(1200);
  expect(rows[1]!.financing).toBe(-100);
});
