"use client";

import { useEffect, useMemo, useState } from "react";
import { auditSubscriptions, type BillingCadence, type SubscriptionItem } from "./subscriptionBudgetModel";
import "./studentUtilities.css";

const STORAGE_KEY = "lycium-subscription-budget-v1";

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

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as {
        items?: SubscriptionItem[];
        hourlyWage?: string;
        returnPct?: string;
      } | null;
      if (Array.isArray(saved?.items)) setItems(saved.items);
      if (typeof saved?.hourlyWage === "string") setHourlyWage(saved.hourlyWage);
      if (typeof saved?.returnPct === "string") setReturnPct(saved.returnPct);
    } catch { /* Optional saved state */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, hourlyWage, returnPct })); } catch { /* Ignore */ }
  }, [items, hourlyWage, returnPct, hydrated]);

  const audit = useMemo(
    () => auditSubscriptions(items, { hourlyWage: Number(hourlyWage), annualReturnPercent: Number(returnPct), impulsePrice: Number(impulsePrice) }),
    [items, hourlyWage, returnPct, impulsePrice],
  );

  const clearDraft = () => { setNewName(""); setNewCost(""); setNewCadence("monthly"); setEditingId(null); };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Number(newCost);
    if (!newName.trim() || !Number.isFinite(cost) || cost <= 0) return;
    const change = { name: newName.trim(), cost, cadence: newCadence };
    const id = editingId ?? crypto.randomUUID();
    setItems(curr => editingId ? curr.map(item => item.id === id ? { ...item, ...change } : item) : [...curr, { id, ...change, keep: true }]);
    clearDraft();
  };

  return (
    <div className="utility-chemistry">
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
        <div className="utility-row-actions"><button type="submit" className="utility-primary-button" disabled={!newName.trim() || !Number.isFinite(Number(newCost)) || Number(newCost) <= 0}>{editingId ? "Save subscription" : "Add subscription"}</button>{editingId && <button type="button" className="utility-chip" onClick={clearDraft}>Cancel edit</button>}</div>
      </form>

      <div className="utility-list-card">
        <strong style={{ fontSize: ".8rem" }}>Subscriptions (toggle Keep vs Cut)</strong>
        {items.length === 0 && <p>No subscriptions yet. Add one to start your audit.</p>}
        {items.map(item => (
          <div key={item.id} className="utility-list-row">
            <span><strong>{item.name}</strong> · ${item.cost.toFixed(2)} / {item.cadence}</span>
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
              <button type="button" className="utility-chip" aria-label={`Remove ${item.name}`} onClick={() => { if (editingId === item.id) clearDraft(); setItems(curr => curr.filter(s => s.id !== item.id)); }}>Remove</button>
            </div>
          </div>
        ))}
      </div>

      <div className="utility-data-results">
        <div><span>All subscriptions (monthly / annual)</span><strong><output aria-live="polite">${audit.totalMonthly.toFixed(2)}/mo · ${audit.totalAnnual.toFixed(2)}/yr</output></strong></div>
        <div><span>Yearly savings from Cut items</span><strong>${audit.cutAnnualSavings.toFixed(2)}/yr (${audit.cutMonthlySavings.toFixed(2)}/mo)</strong></div>
        <div><span>5-yr compounded value if Cut saved ({returnPct}%/yr)</span><strong>${audit.fiveYearInvestedCutSavings.toFixed(2)}</strong></div>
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
