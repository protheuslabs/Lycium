"use client";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { annualizedSubscriptionCost, auditSubscriptions, validateSubscriptionItems, type BillingCadence, type SubscriptionItem } from "./subscriptionBudgetModel";
import "./studentUtilities.css";
import "./subscriptionBudgetRefinements.css";

const STORAGE_KEY = "lycium-subscription-budget-v1";
const numberOrNull = (value: string) => value.trim() && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;

function csvCell(value: string): string {
  const safe = /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const DEFAULT_SUBS: SubscriptionItem[] = [
  { id: "s1", name: "Streaming Video", cost: 15.99, cadence: "monthly", keep: true },
  { id: "s2", name: "Music Student Plan", cost: 5.99, cadence: "monthly", keep: true },
  { id: "s3", name: "Unused Cloud Storage", cost: 9.99, cadence: "monthly", keep: false },
];

export function SubscriptionBudgetUtility() {
  const [items, setItems] = useState<SubscriptionItem[]>(DEFAULT_SUBS);
  const [hourlyWage, setHourlyWage] = useState("18");
  const [returnPct, setReturnPct] = useState("7");
  const [impulsePrice, setImpulsePrice] = useState("75");
  const [newName, setNewName] = useState("");
  const [newCost, setNewCost] = useState("");
  const [newCadence, setNewCadence] = useState<BillingCadence>("monthly");
  const [hydrated, setHydrated] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ item: SubscriptionItem; index: number } | null>(null);
  const [restoreWarning, setRestoreWarning] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as {
        items?: SubscriptionItem[];
        hourlyWage?: string;
        returnPct?: string;
        impulsePrice?: string;
      } | null;
      if (Array.isArray(saved?.items)) {
        const valid = validateSubscriptionItems(saved.items);
        setItems(valid);
        if (valid.length !== saved.items.length) setRestoreWarning("Some invalid saved subscriptions could not be restored.");
      }
      if (typeof saved?.hourlyWage === "string") setHourlyWage(saved.hourlyWage);
      if (typeof saved?.returnPct === "string") setReturnPct(saved.returnPct);
      if (typeof saved?.impulsePrice === "string") setImpulsePrice(saved.impulsePrice);
    } catch { /* Optional saved state */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, hourlyWage, returnPct, impulsePrice })); } catch { /* Ignore */ }
  }, [items, hourlyWage, returnPct, impulsePrice, hydrated]);

  const validReturn = numberOrNull(returnPct);
  const validImpulse = numberOrNull(impulsePrice);

  const audit = useMemo(
    () => auditSubscriptions(items, { hourlyWage: numberOrNull(hourlyWage), annualReturnPercent: validReturn ?? 0, impulsePrice: validImpulse }),
    [items, hourlyWage, validReturn, validImpulse],
  );

  const clearDraft = () => { setNewName(""); setNewCost(""); setNewCadence("monthly"); setEditingId(null); };

  const exportAudit = () => {
    const rows = [
      ["Subscription", "Billing cadence", "Cost per billing period", "Annualized cost", "Decision"],
      ...items.map((item) => [item.name, item.cadence, item.cost.toFixed(2), annualizedSubscriptionCost(item.cost, item.cadence).toFixed(2), item.keep ? "Keep" : "Cut"]),
    ];
    const content = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `lycium-subscription-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = numberOrNull(newCost);
    if (!newName.trim() || cost === null || !Number.isFinite(annualizedSubscriptionCost(cost, newCadence))) return;
    const change = { name: newName.trim(), cost, cadence: newCadence };
    const id = editingId ?? crypto.randomUUID();
    setItems(curr => editingId ? curr.map(item => item.id === id ? { ...item, ...change } : item) : [...curr, { id, ...change, keep: true }]);
    clearDraft();
  };

  return (
    <div className="utility-chemistry" inert={!hydrated}>
      {restoreWarning && <p role="status">{restoreWarning}</p>}
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>After-tax hourly pay ($/hr)</span><input inputMode="decimal" value={hourlyWage} onChange={e => setHourlyWage(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Impulse buy check ($)</span><input inputMode="decimal" value={impulsePrice} onChange={e => setImpulsePrice(e.target.value)} /></label>
      </div>

      <form onSubmit={addItem} className="utility-list-card">
        <strong style={{ fontSize: ".8rem" }}>{editingId ? "Edit recurring expense" : "Add recurring expense"}</strong>
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Service name</span><input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Gym, Adobe, Discord Nitro" /></label>
          <label className="utility-chem-field"><span>Cost ($)</span><input inputMode="decimal" value={newCost} onChange={e => setNewCost(e.target.value)} placeholder="12.99" /></label>
          <label className="utility-chem-field">
            <span>Billing cadence</span>
            <select value={newCadence} onChange={e => setNewCadence(e.target.value as BillingCadence)}>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </label>
          <label className="utility-chem-field"><span>Annual return for 5-yr comp (%)</span><input inputMode="decimal" value={returnPct} onChange={e => setReturnPct(e.target.value)} /></label>
        </div>
        <div className="utility-row-actions"><button type="submit" className="utility-primary-button" disabled={!newName.trim() || numberOrNull(newCost) === null || !Number.isFinite(annualizedSubscriptionCost(Number(newCost), newCadence))}>{editingId ? "Save subscription" : "Add subscription"}</button>{editingId && <button type="button" className="utility-chip" onClick={clearDraft}>Cancel edit</button>}</div>
      </form>

      <section className="subscription-ledger">
        <header><div><h3>Recurring costs</h3><span>{items.length} subscription{items.length === 1 ? "" : "s"}</span></div><button type="button" onClick={exportAudit} disabled={!items.length}><Download size={14} /> Export CSV</button></header>
        {items.length === 0 && <p>No subscriptions yet. Add one to start your audit.</p>}
        {items.map(item => (
          <div key={item.id} className="utility-list-row subscription-row">
            <span><strong>{item.name}</strong><small>${item.cost.toFixed(2)} / {item.cadence}</small></span>
            <div className="utility-row-actions">
              <button
                type="button"
                className="utility-chip"
                aria-pressed={item.keep}
                onClick={() => setItems(curr => curr.map(s => (s.id === item.id ? { ...s, keep: !s.keep } : s)))}
              >
                {item.keep ? "Keep" : "Cut"}
              </button>
              <button type="button" className="utility-chip" aria-label={`Edit ${item.name}`} onClick={() => { setEditingId(item.id); setNewName(item.name); setNewCost(String(item.cost)); setNewCadence(item.cadence); }}>Edit</button>
              <button type="button" className="utility-chip" aria-label={`Remove ${item.name}`} onClick={() => { if (editingId === item.id) clearDraft(); setRemoved({ item, index: items.indexOf(item) }); setItems(curr => curr.filter(s => s.id !== item.id)); }}>Remove</button>
            </div>
          </div>
        ))}
      </section>

      {removed && <div role="status" className="utility-row-actions">Removed {removed.item.name}. <button type="button" className="utility-chip" onClick={() => { const { item, index } = removed; setItems(current => { const next = [...current]; next.splice(index, 0, item); return next; }); setRemoved(null); }}>Undo removal</button></div>}
      <div className="subscription-summary">
        <div><span>All subscriptions (monthly / annual)</span><strong><output aria-live="polite">${audit.totalMonthly.toFixed(2)}/mo · ${audit.totalAnnual.toFixed(2)}/yr</output></strong></div>
        <div><span>Remaining monthly cost after cuts</span><strong>${audit.keptMonthly.toFixed(2)}/mo</strong></div>
        <div><span>Yearly savings from Cut items</span><strong>${audit.cutAnnualSavings.toFixed(2)}/yr (${audit.cutMonthlySavings.toFixed(2)}/mo)</strong></div>
        <div><span>5-yr compounded value if Cut saved ({returnPct}%/yr)</span><strong>{validReturn === null ? "Enter a valid return" : !Number.isFinite(audit.fiveYearInvestedCutSavings) ? "Projection out of range" : `$${audit.fiveYearInvestedCutSavings.toFixed(2)}`}</strong></div>
        {audit.workHoursPerYearTotal !== null && (
          <div><span>Hours of work to pay all subscriptions</span><strong>{audit.workHoursPerYearTotal.toFixed(1)} hrs/yr</strong></div>
        )}
        {audit.impulseHoursOfWork !== null && (
          <div><span>True cost of ${Number(impulsePrice || 0).toFixed(2)} purchase</span><strong>{audit.impulseHoursOfWork.toFixed(2)} hours worked</strong></div>
        )}
      </div>
    </div>
  );
}
