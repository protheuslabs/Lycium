"use client";

import { useEffect, useState } from "react";
import { Check, Download, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./mealPlannerRefinements.css";
import "./plannerEditing.css";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
type GroceryItem = { id: string; name: string; done: boolean };
const STORAGE_KEY = "lycium-meal-grocery-v1";

export function MealPlannerUtility() {
  const [meals, setMeals] = useState<Record<string, string>>({});
  const [groceries, setGroceries] = useState<GroceryItem[]>([]);
  const [itemDraft, setItemDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [exportStatus, setExportStatus] = useState("");
  const [removed, setRemoved] = useState<{ item: GroceryItem; index: number } | null>(null);
  const [cleared, setCleared] = useState<GroceryItem[]>([]);
  const [alphabetical, setAlphabetical] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { meals?: Record<string, string>; groceries?: GroceryItem[] };
        if (parsed.meals) setMeals(parsed.meals);
        if (parsed.groceries) setGroceries(parsed.groceries);
      }
    } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ meals, groceries })); } catch { /* Optional */ }
  }, [meals, groceries, hydrated]);

  const exportPlan = () => {
    const lines = ["# Weekly meal plan", "", ...DAYS.flatMap((day) => [`## ${day}`, meals[day]?.trim() || "No meal planned", ""]), "## Grocery list", ...groceries.map((item) => `- [${item.done ? "x" : " "}] ${item.name}`)];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lycium-weekly-meal-plan.md";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setExportStatus("Downloaded meal plan and grocery checklist.");
  };

  const purchasedCount = groceries.filter((item) => item.done).length;

  return (
    <div className="utility-chemistry meal-planner" inert={!hydrated}>
      <section className="meal-week-grid" aria-label="Weekly meal plan">
        {DAYS.map((day) => (
          <label key={day} className="utility-chem-field">
            <span>{day}</span>
            <input disabled={!hydrated} placeholder="Dinner / meal…" value={meals[day] ?? ""} onChange={(e) => setMeals((curr) => ({ ...curr, [day]: e.target.value }))} />
          </label>
        ))}
      </section>

      <div className="meal-actions"><span>{DAYS.filter((day) => meals[day]?.trim()).length} of 7 days planned</span><button type="button" className="utility-chip" onClick={exportPlan}><Download size={14} /> Export plan</button></div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!itemDraft.trim()) return;
          setGroceries((curr) => [...curr, { id: crypto.randomUUID(), name: itemDraft.trim(), done: false }]);
          setItemDraft("");
        }}
        className="utility-row-actions meal-grocery-form"
      >
        <input disabled={!hydrated} aria-label="Grocery item" placeholder="Add grocery item…" value={itemDraft} onChange={(e) => setItemDraft(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      {groceries.length > 0 && (
        <section className="meal-grocery-list">
          <header><div><h3>Grocery checklist</h3><span>{purchasedCount} of {groceries.length} gathered</span></div><button type="button" className="utility-chip" onClick={() => { setCleared(current => [...current, ...groceries.filter(item => item.done && !current.some(old => old.id === item.id))]); if (editing && groceries.some(item => item.id === editing.id && item.done)) setEditing(null); setGroceries(current => current.filter(item => !item.done)); }} disabled={!purchasedCount}>Clear gathered</button></header>
          <div className="meal-grocery-progress" role="progressbar" aria-label="Grocery items gathered" aria-valuemin={0} aria-valuemax={groceries.length} aria-valuenow={purchasedCount}><span style={{ width: `${(purchasedCount / groceries.length) * 100}%` }} /></div>
          <button type="button" className="utility-chip" aria-pressed={alphabetical} onClick={() => setAlphabetical(value => !value)}>Alphabetical order</button>
          {(alphabetical ? [...groceries].sort((a, b) => a.name.localeCompare(b.name)) : groceries).map((g) => (
            <div key={g.id} className={`meal-grocery-row${g.done ? " is-done" : ""}`}>
              <button type="button" className="meal-grocery-toggle" aria-label={`Mark ${g.name} ${g.done ? "not gathered" : "gathered"}`} aria-pressed={g.done} onClick={() => setGroceries((curr) => curr.map((i) => (i.id === g.id ? { ...i, done: !i.done } : i)))}>
                <Check size={12} />
              </button>
              <span>{g.name}</span>
              <button type="button" className="meal-grocery-remove" aria-label={`Edit ${g.name}`} onClick={() => setEditing({ id: g.id, name: g.name })}><Pencil size={12}/></button>
              <button type="button" className="meal-grocery-remove" aria-label={`Remove ${g.name}`} onClick={() => { setRemoved({ item: g, index: groceries.findIndex(item => item.id === g.id) }); if (editing?.id === g.id) setEditing(null); setGroceries(curr => curr.filter(i => i.id !== g.id)); }}>
                <Trash2 size={12} />
              </button>
              {editing?.id === g.id && <form className="planner-inline-edit" onSubmit={event => { event.preventDefault(); if (!editing.name.trim()) return; setGroceries(current => current.map(item => item.id === g.id ? { ...item, name: editing.name.trim() } : item)); setEditing(null); }}>
                <label>Grocery name<input required maxLength={150} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
                <button type="submit">Save grocery</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
              </form>}
            </div>
          ))}
        </section>
      )}
      {removed && <button type="button" className="utility-chip" onClick={() => { setGroceries(current => { const next = [...current]; next.splice(Math.min(removed.index, next.length), 0, removed.item); return next; }); setRemoved(null); }}>Undo removal of {removed.item.name}</button>}
      {cleared.length > 0 && <button type="button" className="utility-chip" onClick={() => { setGroceries(current => [...current, ...cleared.filter(item => !current.some(existing => existing.id === item.id))]); setCleared([]); }}><RotateCcw size={14}/> Undo clearing groceries</button>}
      {exportStatus && <p role="status">{exportStatus}</p>}
    </div>
  );
}
