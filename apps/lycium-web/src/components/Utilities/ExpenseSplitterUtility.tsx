"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateExpenseSettlement, formatCurrencyCents, type SplitExpense, type SplitParticipant } from "./expenseSplitterModel";
import "./studentUtilities.css";

const STORAGE_KEY = "lycium-expense-splitter-v1";

const DEFAULT_PARTICIPANTS: SplitParticipant[] = [
  { id: "u1", name: "Alex" },
  { id: "u2", name: "Jordan" },
  { id: "u3", name: "Sam" },
];

export function ExpenseSplitterUtility() {
  const [participants, setParticipants] = useState<SplitParticipant[]>(DEFAULT_PARTICIPANTS);
  const [expenses, setExpenses] = useState<SplitExpense[]>([
    { id: "e1", title: "Groceries", payerId: "u1", amount: 54, taxTipPercent: 0, splitAmongIds: ["u1", "u2", "u3"] },
    { id: "e2", title: "Pizza delivery", payerId: "u2", amount: 30, taxTipPercent: 15, splitAmongIds: ["u1", "u2", "u3"] },
  ]);
  const [newPerson, setNewPerson] = useState("");
  const [title, setTitle] = useState("");
  const [payerId, setPayerId] = useState("u1");
  const [amount, setAmount] = useState("");
  const [taxTip, setTaxTip] = useState("0");
  const [splitAmongIds, setSplitAmongIds] = useState<string[]>(DEFAULT_PARTICIPANTS.map(p => p.id));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [expenseError, setExpenseError] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as { participants?: SplitParticipant[]; expenses?: SplitExpense[] } | null;
      if (saved?.participants?.length && Array.isArray(saved.expenses)) {
        setParticipants(saved.participants);
        setExpenses(saved.expenses);
        setSplitAmongIds(saved.participants.map(person => person.id));
        setPayerId(saved.participants[0]!.id);
      }
    } catch { /* Optional saved group ledger */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ participants, expenses })); } catch { /* Ignore */ }
  }, [participants, expenses, hydrated]);

  const summary = useMemo(() => calculateExpenseSettlement(participants, expenses), [participants, expenses]);

  const addPerson = () => {
    const name = newPerson.trim();
    if (!name) return;
    const id = crypto.randomUUID();
    if (!editingId && participants.every(person => splitAmongIds.includes(person.id))) {
      setSplitAmongIds(current => [...current, id]);
    }
    setParticipants(curr => [...curr, { id, name }]);
    setNewPerson("");
  };

  const addExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount);
    if (!title.trim() || !Number.isFinite(val) || val <= 0) {
      setExpenseError("Enter a description and a positive, finite amount."); return;
    }
    const validSplit = splitAmongIds.filter(id => participants.some(p => p.id === id));
    if (!validSplit.length) { setExpenseError("Select at least one person to split this expense."); return; }
    setExpenseError("");
    const nextExpense: SplitExpense = {
      id: editingId ?? `e${Date.now()}`,
      title: title.trim(),
      payerId: participants.some(p => p.id === payerId) ? payerId : participants[0]!.id,
      amount: val,
      taxTipPercent: Number(taxTip) || 0,
      splitAmongIds: validSplit,
    };
    setExpenses(curr =>
      editingId ? curr.map(item => (item.id === editingId ? nextExpense : item)) : [...curr, nextExpense],
    );
    setEditingId(null);
    setTitle("");
    setAmount("");
    setTaxTip("0");
    setSplitAmongIds(participants.map(p => p.id));
  };

  const startEdit = (exp: SplitExpense) => {
    setExpenseError("");
    setEditingId(exp.id);
    setTitle(exp.title);
    setPayerId(exp.payerId);
    setAmount(String(exp.amount));
    setTaxTip(String(exp.taxTipPercent ?? 0));
    setSplitAmongIds(exp.splitAmongIds.length ? exp.splitAmongIds : participants.map(p => p.id));
  };

  const copySummary = async () => {
    const lines = summary.transfers.length
      ? summary.transfers.map(t => `${t.fromName} pays ${t.toName} ${formatCurrencyCents(t.amountCents)}`)
      : ["Everyone is settled up!"];
    try {
      await navigator.clipboard.writeText(`Group Total: ${formatCurrencyCents(summary.totalCents)}\n${lines.join("\n")}`);
      setCopied("Copied settlement summary.");
    } catch { setCopied("Clipboard unavailable."); }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions">
        <input aria-label="New roommate or friend name" value={newPerson} onChange={e => setNewPerson(e.target.value)} placeholder="Add person…" style={{ flex: "1 1 140px", minHeight: 38, padding: "6px 10px", border: "1px solid var(--lycium-color-border)", borderRadius: 7, background: "var(--lycium-color-surface)", color: "inherit" }} />
        <button type="button" className="utility-chem-action" onClick={addPerson}>Add person</button>
      </div>

      <form onSubmit={addExpense} className="utility-list-card">
        <strong style={{ fontSize: ".8rem" }}>{editingId ? "Edit shared expense" : "Add shared expense"}</strong>
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Item</span><input aria-label="Expense description" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Airbnb, Uber, Utilities" /></label>
          <label className="utility-chem-field"><span>Paid by</span><select aria-label="Paid by" value={payerId} onChange={e => setPayerId(e.target.value)}>{participants.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="utility-chem-field"><span>Amount ($)</span><input aria-label="Expense amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="45.00" /></label>
          <label className="utility-chem-field"><span>Tax/Tip (%)</span><input aria-label="Tax or tip percent" inputMode="decimal" value={taxTip} onChange={e => setTaxTip(e.target.value)} placeholder="0" /></label>
        </div>
        <div className="utility-chip-row" style={{ flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: "0.75rem", opacity: 0.75 }}>Split among:</span>
          {participants.map(p => (
            <label key={p.id} className="utility-chip" style={{ display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={splitAmongIds.includes(p.id)}
                onChange={() => setSplitAmongIds(curr => curr.includes(p.id) ? curr.filter(id => id !== p.id) : [...curr, p.id])}
              />
              {p.name}
            </label>
          ))}
        </div>
        {expenseError && <p role="alert">{expenseError}</p>}
        <div className="utility-row-actions">
          <button type="submit" className="utility-primary-button">{editingId ? "Save expense" : "Add expense"}</button>
          {editingId && <button type="button" className="utility-chip" onClick={() => { setEditingId(null); setTitle(""); setAmount(""); setTaxTip("0"); setExpenseError(""); setSplitAmongIds(participants.map(p => p.id)); }}>Cancel</button>}
        </div>
      </form>

      {expenses.length > 0 && (
        <div className="utility-list-card">
          <strong style={{ fontSize: ".8rem" }}>Expenses ({expenses.length})</strong>
          {expenses.map(exp => {
            const payer = participants.find(p => p.id === exp.payerId)?.name ?? "Unknown";
            return (
              <div key={exp.id} className="utility-list-row">
                <span><strong>{exp.title}</strong> · paid by {payer} (${exp.amount.toFixed(2)}{exp.taxTipPercent ? ` + ${exp.taxTipPercent}%` : ""})</span>
                <div className="utility-row-actions">
                  <button type="button" className="utility-chip" onClick={() => startEdit(exp)}>Edit</button>
                  <button type="button" className="utility-chip" onClick={() => setExpenses(curr => curr.filter(item => item.id !== exp.id))}>Remove</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="utility-data-results">
        <div><span>Total group spending</span><strong><output aria-live="polite">{formatCurrencyCents(summary.totalCents)}</output></strong></div>
        {summary.balances.map(b => (
          <div key={b.id}>
            <span>{b.name}</span>
            <strong style={{ color: b.netCents > 0 ? "#16a34a" : b.netCents < 0 ? "#dc2626" : undefined }}>
              {b.netCents >= 0 ? `+${formatCurrencyCents(b.netCents)}` : formatCurrencyCents(b.netCents)}
            </strong>
          </div>
        ))}
      </div>

      <div className="utility-verdict is-reject">
        <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
          <strong>Minimum transfers to settle up</strong>
          <button type="button" className="utility-chip" onClick={() => void copySummary()}>Copy summary</button>
        </div>
        {summary.transfers.length ? (
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {summary.transfers.map((t, idx) => (
              <li key={idx}><strong>{t.fromName}</strong> pays <strong>{t.toName}</strong> {formatCurrencyCents(t.amountCents)}</li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: "6px 0 0" }}>Everyone is balanced ($0.00 owed).</p>
        )}
      </div>
      {copied && <p role="status">{copied}</p>}
    </div>
  );
}
