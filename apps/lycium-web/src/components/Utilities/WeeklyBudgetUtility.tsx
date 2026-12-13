"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type BudgetExpense = { id: string; label: string; amount: number };
const STORAGE_KEY = "lycium-weekly-budget-v1";

export function WeeklyBudgetUtility() {
  const [income, setIncome] = useState("400");
  const [savingsGoal, setSavingsGoal] = useState("100");
  const [expenses, setExpenses] = useState<BudgetExpense[]>([
    { id: "b1", label: "Groceries", amount: 85 },
    { id: "b2", label: "Transit", amount: 25 },
  ]);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { income?: string; savingsGoal?: string; expenses?: BudgetExpense[] };
        if (parsed.income) setIncome(parsed.income);
        if (parsed.savingsGoal) setSavingsGoal(parsed.savingsGoal);
        if (parsed.expenses) setExpenses(parsed.expenses);
      }
    } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ income, savingsGoal, expenses })); } catch { /* Optional */ }
  }, [income, savingsGoal, expenses]);

  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const remaining = (Number(income) || 0) - (Number(savingsGoal) || 0) - totalSpent;

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Weekly Income ($)</span><input type="number" min={0} value={income} onChange={(e) => setIncome(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Savings Goal ($)</span><input type="number" min={0} value={savingsGoal} onChange={(e) => setSavingsGoal(e.target.value)} /></label>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = Number(amount);
          if (!label.trim() || !(val > 0)) return;
          setExpenses((curr) => [...curr, { id: `ex-${Date.now()}`, label: label.trim(), amount: val }]);
          setLabel("");
          setAmount("");
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <input aria-label="Expense label" placeholder="Expense…" value={label} onChange={(e) => setLabel(e.target.value)} style={{ flex: 1 }} />
        <input type="number" min={0} step="0.01" aria-label="Amount" placeholder="$" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ width: 84 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-data-results">
        <div><span>Total expenses</span><strong>${totalSpent.toFixed(2)}</strong></div>
        <div>
          <span>Remaining</span>
          <strong style={{ color: remaining >= 0 ? "#16a34a" : "#dc2626" }}>${remaining.toFixed(2)}</strong>
        </div>
      </div>

      {expenses.length > 0 && (
        <div className="utility-list-card">
          {expenses.map((e) => (
            <div key={e.id} className="utility-list-row">
              <span style={{ flex: 1 }}>{e.label}</span>
              <strong>${e.amount.toFixed(2)}</strong>
              <button type="button" className="utility-chip" aria-label={`Remove ${e.label}`} onClick={() => setExpenses((curr) => curr.filter((i) => i.id !== e.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
