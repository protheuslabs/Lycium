import { describe, expect, it } from "vitest";
import { calculateExpenseSettlement, formatCurrencyCents } from "./expenseSplitterModel";

describe("expense splitter model", () => {
  it("computes balances with tax/tip and simplifies transfers accurately", () => {
    const people = [
      { id: "a", name: "Alex" },
      { id: "b", name: "Jordan" },
      { id: "c", name: "Sam" },
    ];
    const summary = calculateExpenseSettlement(people, [
      { id: "1", title: "Dinner", payerId: "a", amount: 60, taxTipPercent: 20, splitAmongIds: ["a", "b", "c"] }, // $72 total -> $24 each
      { id: "2", title: "Uber", payerId: "b", amount: 18, taxTipPercent: 0, splitAmongIds: ["a", "b", "c"] }, // $6 each
    ]);
    // Total = $90 -> $30 owed each. Alex paid $72 (+42), Jordan paid $18 (-12), Sam paid $0 (-30)
    expect(summary.totalCents).toBe(9000);
    expect(summary.transfers).toHaveLength(2);
    expect(formatCurrencyCents(summary.transfers[0]!.amountCents)).toBe("$30.00");
    const totalSettled = summary.transfers.reduce((sum, t) => sum + t.amountCents, 0);
    expect(totalSettled).toBe(4200);
  });
});

it("rounds decimal half-cents once and rejects unsafe ledger amounts", () => {
  const people = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
  const expense = { id: "1", title: "Fee", payerId: "a", amount: 1, taxTipPercent: 0.5, splitAmongIds: ["a", "b"] };
  const result = calculateExpenseSettlement(people, [expense]);
  expect(result.totalCents).toBe(101);
  expect(result.balances.map(person => person.owedCents)).toEqual([51, 50]);
  expect(result.transfers[0]?.amountCents).toBe(50);
  expect(calculateExpenseSettlement(people, [{ ...expense, amount: 1.005, taxTipPercent: 0 }]).totalCents).toBe(101);
  for (const patch of [{ amount: 1e308 }, { amount: .001, taxTipPercent: 0 }, { taxTipPercent: -3 }, { taxTipPercent: Infinity }]) {
    expect(() => calculateExpenseSettlement(people, [{ ...expense, ...patch }])).toThrow();
  }
  expect(() => calculateExpenseSettlement(people, [{ ...expense, amount: 6e9 }, { ...expense, amount: 6e9 }])).toThrow(/Group spending/);
});

it("rejects an unknown payer and missing, unknown or repeated split participants rather than changing a ledger silently", () => {
  const people = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
  const expense = { id: "1", title: "Fee", payerId: "a", amount: 10, taxTipPercent: 0, splitAmongIds: ["a", "b"] };
  expect(() => calculateExpenseSettlement(people, [{ ...expense, payerId: "missing" }])).toThrow(/payer/);
  for (const splitAmongIds of [[], ["a", "missing"], ["a", "a"]]) {
    expect(() => calculateExpenseSettlement(people, [{ ...expense, splitAmongIds }])).toThrow(/participants/);
  }
});
