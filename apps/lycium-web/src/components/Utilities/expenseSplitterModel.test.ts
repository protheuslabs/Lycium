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
