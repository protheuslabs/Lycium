"use client";

import { useEffect, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { budgetTotals, usdCents } from "./businessAmounts";
import "./studentUtilities.css";
import "./weeklyBudgetRefinements.css";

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
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { income?: string; savingsGoal?: string; expenses?: BudgetExpense[] };
        if (typeof parsed.income === "string") setIncome(parsed.income);
        if (typeof parsed.savingsGoal === "string") setSavingsGoal(parsed.savingsGoal);
        if (parsed.expenses) setExpenses(parsed.expenses);
      }
    } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ income, savingsGoal, expenses })); } catch { /* Optional */ }
  }, [income, savingsGoal, expenses, hydrated]);

  const [editing, setEditing] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const totals = budgetTotals(income, savingsGoal, expenses.map(e => e.amount));
  const totalSpent = totals?.spent ?? 0;
  const remaining = totals?.remaining ?? 0;
  const spendable = totals?.available ?? 0;
  const budgetUsePercent = spendable ? Math.min(100, Math.round((totalSpent / spendable) * 100)) : totalSpent > 0 ? 100 : 0;

  const exportBudget = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [
      ["Weekly budget", "Amount"],
      ["Income", Number(income || 0).toFixed(2)],
      ["Savings goal", Number(savingsGoal || 0).toFixed(2)],
      ...expenses.map((expense) => [expense.label, expense.amount.toFixed(2)]),
      ["Total expenses", totalSpent.toFixed(2)],
      ["Remaining after savings", remaining.toFixed(2)],
    ];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `lycium-weekly-budget-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Weekly Income ($)</span><input type="number" min={0} step="0.01" value={income} onChange={(e) => setIncome(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Savings Goal ($)</span><input type="number" min={0} step="0.01" value={savingsGoal} onChange={(e) => setSavingsGoal(e.target.value)} /></label>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = Number(amount);
          if (!label.trim() || usdCents(amount) === null || !(val > 0)) return;
          setExpenses((curr) => [...curr, { id: crypto.randomUUID(), label: label.trim(), amount: val }]);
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

      <section className="weekly-budget-summary">
        <header><div><h3>Weekly snapshot</h3><span>{totals ? `${budgetUsePercent}% of spendable budget used` : "Complete the budget inputs"}</span></div><button type="button" className="utility-chip" disabled={!totals} onClick={exportBudget}><Download size={14} /> Export CSV</button></header>
        {!totals && <p role="alert">Enter nonnegative income and savings with no more than two decimal places.</p>}
        {totals && <><div className="weekly-budget-track" role="progressbar" aria-label="Weekly spending against income after savings goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={budgetUsePercent}><span className={remaining < 0 ? "is-over" : ""} style={{ width: `${budgetUsePercent}%` }} /></div>
        <div className="weekly-budget-metrics">
          <div><span>Expenses</span><strong>${totalSpent.toFixed(2)}</strong></div>
          <div><span>Remaining after savings</span><strong className={remaining >= 0 ? "is-positive" : "is-negative"}>${remaining.toFixed(2)}</strong></div>
          <div><span>Income available after goal</span><strong>${spendable.toFixed(2)}</strong></div>
        </div></>}
      </section>

      {expenses.length > 0 && (
        <section className="weekly-expense-ledger">
          <h3>Expenses <span>{expenses.length}</span></h3>
          {expenses.map((e) => (
            <div key={e.id} className={`utility-list-row${editing === e.id ? " is-editing" : ""}`}>
              {editing === e.id ? <form className="grid gap-2" onSubmit={event => {
                event.preventDefault();
                const cents = usdCents(editAmount);
                if (cents === null || cents <= 0 || !editLabel.trim()) return;
                setExpenses(old => old.map(item => item.id === e.id ? { ...item, label: editLabel.trim(), amount: cents / 100 } : item));
                setEditing(null);
              }}><label className="utility-chem-field">Edit expense label<input value={editLabel} onChange={event => setEditLabel(event.target.value)}/></label><label className="utility-chem-field">Edit expense amount<input type="number" min="0.01" step="0.01" value={editAmount} onChange={event => setEditAmount(event.target.value)}/></label><button type="submit" className="utility-chip">Save expense</button><button type="button" className="utility-chip" onClick={() => setEditing(null)}>Cancel</button></form> : <span>{e.label}</span>}
              <strong>${e.amount.toFixed(2)}</strong>
              {editing !== e.id && <button type="button" className="utility-chip" aria-label={`Edit ${e.label}`} onClick={() => { setEditing(e.id); setEditLabel(e.label); setEditAmount(String(e.amount)); }}>Edit</button>}
              <button type="button" className="utility-chip" aria-label={`Remove ${e.label}`} onClick={() => setExpenses((curr) => curr.filter((i) => i.id !== e.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
