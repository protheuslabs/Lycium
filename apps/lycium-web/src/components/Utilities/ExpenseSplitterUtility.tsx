"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, UserPlus } from "lucide-react";
import { calculateExpenseSettlement, expenseTotalCents, formatCurrencyCents, type SplitExpense, type SplitParticipant } from "./expenseSplitterModel";
import "./studentUtilities.css";
import "./expenseSplitterRefinements.css";

const STORAGE_KEY = "lycium-expense-splitter-v1";

const DEFAULT_PARTICIPANTS: SplitParticipant[] = [
  { id: "u1", name: "Alex" },
  { id: "u2", name: "Jordan" },
  { id: "u3", name: "Sam" },
];

function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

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
  const [reverseLedger, setReverseLedger] = useState(false);
  const [removedExpense, setRemovedExpense] = useState<{ expense: SplitExpense; index: number } | null>(null);
  const [personEdit, setPersonEdit] = useState<{ id: string; name: string } | null>(null);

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

  const { summary, ledgerError } = useMemo(() => {
    try { return { summary: calculateExpenseSettlement(participants, expenses), ledgerError: "" }; }
    catch (cause) { return { summary: null, ledgerError: cause instanceof Error ? cause.message : "Check the saved ledger." }; }
  }, [participants, expenses]);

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
    if (!participants.some(p => p.id === payerId)) { setExpenseError("Select a valid payer for this expense."); return; }
    const validSplit = splitAmongIds.filter(id => participants.some(p => p.id === id));
    if (!validSplit.length) { setExpenseError("Select at least one person to split this expense."); return; }
    const taxRate = taxTip.trim() === "" ? 0 : Number(taxTip);
    if (!Number.isFinite(taxRate) || taxRate < 0) {
      setExpenseError("Enter a nonnegative, finite tax or tip percentage."); return;
    }
    const nextExpense: SplitExpense = {
      id: editingId ?? crypto.randomUUID(),
      title: title.trim(),
      payerId,
      amount: val,
      taxTipPercent: taxRate,
      splitAmongIds: validSplit,
    };
    const nextExpenses = editingId ? expenses.map(item => item.id === editingId ? nextExpense : item) : [...expenses, nextExpense];
    try { calculateExpenseSettlement(participants, nextExpenses); }
    catch (cause) { setExpenseError(cause instanceof Error ? cause.message : "Check the expense details."); return; }
    setExpenseError("");
    setExpenses(nextExpenses);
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
    setSplitAmongIds(exp.splitAmongIds.filter(id => participants.some(person => person.id === id)));
  };

  const copySummary = async () => {
    if (!summary) return;
    const lines = summary.transfers.length
      ? summary.transfers.map(t => `${t.fromName} pays ${t.toName} ${formatCurrencyCents(t.amountCents)}`)
      : ["Everyone is settled up!"];
    try {
      await navigator.clipboard.writeText(`Group Total: ${formatCurrencyCents(summary.totalCents)}\n${lines.join("\n")}`);
      setCopied("Copied settlement summary.");
    } catch { setCopied("Clipboard unavailable."); }
  };

  const exportLedger = () => {
    if (!summary) return;
    const rows = [
      ["Expense", "Paid by", "Base amount", "Tax / tip percent", "Total amount", "Split among"],
      ...expenses.map((expense) => {
        const totalCents = expenseTotalCents(expense.amount, expense.taxTipPercent);
        const payer = participants.find((person) => person.id === expense.payerId)?.name ?? "Unknown";
        const splitNames = participants.filter((person) => expense.splitAmongIds.includes(person.id)).map((person) => person.name).join("; ");
        return [expense.title, payer, expense.amount.toFixed(2), String(expense.taxTipPercent ?? 0), (totalCents / 100).toFixed(2), splitNames];
      }),
    ];
    const content = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `lycium-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry" inert={!hydrated}>
      <div className="expense-add-person">
        <label className="utility-chem-field"><span>Group members</span><input aria-label="New roommate or friend name" value={newPerson} onChange={e => setNewPerson(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPerson(); } }} placeholder="Add a roommate or trip member…" /></label>
        <button type="button" className="utility-chem-action" onClick={addPerson}><UserPlus size={14} /> Add person</button>
      </div>

      <details className="utility-list-card">
        <summary>Manage group members</summary>
        {participants.map(person => <div className="utility-list-row" key={person.id}>
          <span>{person.name}</span><button type="button" className="utility-chip" aria-label={`Rename ${person.name}`} onClick={() => setPersonEdit({ id: person.id, name: person.name })}>Rename</button>
        </div>)}
        {personEdit && <form onSubmit={event => {
          event.preventDefault();
          if (!personEdit.name.trim()) return;
          setParticipants(items => items.map(item => item.id === personEdit.id ? { ...item, name: personEdit.name.trim() } : item));
          setPersonEdit(null);
        }}>
          <label className="utility-chem-field"><span>Correct member name</span><input value={personEdit.name} onChange={event => setPersonEdit({ ...personEdit, name: event.target.value })}/></label>
          <div className="utility-row-actions"><button className="utility-chip" disabled={!personEdit.name.trim()}>Save name</button><button type="button" className="utility-chip" onClick={() => setPersonEdit(null)}>Cancel rename</button></div>
        </form>}
      </details>
      <form onSubmit={addExpense} className="utility-list-card">
        <strong style={{ fontSize: ".8rem" }}>{editingId ? "Edit shared expense" : "Add shared expense"}</strong>
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Item</span><input aria-label="Expense description" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Airbnb, Uber, Utilities" /></label>
          <label className="utility-chem-field"><span>Paid by</span><select aria-label="Paid by" value={payerId} onChange={e => setPayerId(e.target.value)}>{!participants.some(p => p.id === payerId) && <option value={payerId}>Choose a payer</option>}{participants.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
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
        <div className="utility-row-actions"><button type="button" disabled={!hydrated} className="utility-chip" onClick={() => setSplitAmongIds(participants.map(person => person.id))}>Select everyone</button>
          <button type="button" disabled={!hydrated} className="utility-chip" onClick={() => setSplitAmongIds([])}>Clear selection</button></div>
        {expenseError && <p role="alert">{expenseError}</p>}
        <div className="utility-row-actions">
          <button type="submit" className="utility-primary-button">{editingId ? "Save expense" : "Add expense"}</button>
          {editingId && <button type="button" className="utility-chip" onClick={() => { setEditingId(null); setTitle(""); setAmount(""); setTaxTip("0"); setExpenseError(""); setSplitAmongIds(participants.map(p => p.id)); }}>Cancel</button>}
        </div>
      </form>

      {expenses.length > 0 && (
        <section className="expense-ledger">
          <header><h3>Expense ledger <span>{expenses.length}</span></h3><button type="button" className="expense-export" disabled={!summary} onClick={exportLedger}><Download size={14} /> Export CSV</button></header>
          <button type="button" className="utility-chip" aria-pressed={reverseLedger} onClick={() => setReverseLedger(v => !v)}>Reverse order</button>
          {(reverseLedger ? [...expenses].reverse() : expenses).map(exp => {
            const payer = participants.find(p => p.id === exp.payerId)?.name ?? "Unknown";
            return (
              <div key={exp.id} className="utility-list-row">
                <span><strong>{exp.title}</strong> · paid by {payer} (${exp.amount.toFixed(2)}{exp.taxTipPercent ? ` + ${exp.taxTipPercent}%` : ""})</span>
                <div className="utility-row-actions">
                  <button type="button" className="utility-chip" onClick={() => startEdit(exp)}>Edit</button>
                  <button type="button" className="utility-chip" onClick={() => { startEdit(exp); setEditingId(null); setTitle(`${exp.title} copy`); }}>Duplicate</button>
                  <button type="button" className="utility-chip" onClick={() => { setRemovedExpense({ expense: exp, index: expenses.indexOf(exp) }); setExpenses(curr => curr.filter(item => item.id !== exp.id)); if (editingId === exp.id) { setEditingId(null); setTitle(""); setAmount(""); setTaxTip("0"); setExpenseError(""); setSplitAmongIds(participants.map(p => p.id)); } }}>Remove</button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {removedExpense && <div role="status" className="utility-row-actions">Removed {removedExpense.expense.title}. <button type="button" className="utility-chip" onClick={() => { const { expense, index } = removedExpense; const next = [...expenses]; next.splice(index, 0, expense); try { calculateExpenseSettlement(participants, next); setExpenses(next); setRemovedExpense(null); } catch (cause) { setExpenseError(cause instanceof Error ? cause.message : "Could not restore expense."); } }}>Undo removal</button></div>}
      {ledgerError && <p role="alert">{ledgerError} Edit or remove the invalid expense to resume settlement.</p>}
      {summary && <>
      <div className="expense-balance-summary">
        <div className="expense-total-card"><span>Total group spending</span><strong><output aria-live="polite">{formatCurrencyCents(summary.totalCents)}</output></strong></div>
        {summary.balances.map(b => (
          <div key={b.id} className={`expense-balance${b.netCents > 0 ? " is-credit" : b.netCents < 0 ? " is-debit" : " is-even"}`}>
            <span>{b.name}</span>
            <strong>
              {b.netCents >= 0 ? `+${formatCurrencyCents(b.netCents)}` : formatCurrencyCents(b.netCents)}
            </strong>
          </div>
        ))}
      </div>

      <section className="expense-settlement">
        <header><div><h3>Settle up</h3><span>{summary.transfers.length ? `${summary.transfers.length} transfer${summary.transfers.length === 1 ? "" : "s"} to balance the group` : "No transfers needed"}</span></div><button type="button" className="utility-chip" onClick={() => void copySummary()}>Copy summary</button></header>
        {summary.transfers.length ? (
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {summary.transfers.map((t, idx) => (
              <li key={idx}><strong>{t.fromName}</strong> pays <strong>{t.toName}</strong> {formatCurrencyCents(t.amountCents)}</li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: "6px 0 0" }}>Everyone is balanced ($0.00 owed).</p>
        )}
      </section>
      </>}
      {copied && <p role="status">{copied}</p>}
    </div>
  );
}
