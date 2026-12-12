"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
type GroceryItem = { id: string; name: string; done: boolean };
const STORAGE_KEY = "lycium-meal-grocery-v1";

export function MealPlannerUtility() {
  const [meals, setMeals] = useState<Record<string, string>>({});
  const [groceries, setGroceries] = useState<GroceryItem[]>([]);
  const [itemDraft, setItemDraft] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { meals?: Record<string, string>; groceries?: GroceryItem[] };
        if (parsed.meals) setMeals(parsed.meals);
        if (parsed.groceries) setGroceries(parsed.groceries);
      }
    } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ meals, groceries })); } catch { /* Optional */ }
  }, [meals, groceries]);

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        {DAYS.map((day) => (
          <label key={day} className="utility-chem-field">
            <span>{day}</span>
            <input placeholder="Dinner / meal…" value={meals[day] ?? ""} onChange={(e) => setMeals((curr) => ({ ...curr, [day]: e.target.value }))} />
          </label>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!itemDraft.trim()) return;
          setGroceries((curr) => [...curr, { id: `gr-${Date.now()}`, name: itemDraft.trim(), done: false }]);
          setItemDraft("");
        }}
        className="utility-row-actions"
      >
        <input aria-label="Grocery item" placeholder="Add grocery item…" value={itemDraft} onChange={(e) => setItemDraft(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      {groceries.length > 0 && (
        <div className="utility-list-card">
          {groceries.map((g) => (
            <div key={g.id} className="utility-list-row">
              <button type="button" className="utility-chip" aria-label={`Toggle ${g.name}`} onClick={() => setGroceries((curr) => curr.map((i) => (i.id === g.id ? { ...i, done: !i.done } : i)))}>
                <Check size={12} />
              </button>
              <span style={{ flex: 1, textDecoration: g.done ? "line-through" : undefined, opacity: g.done ? 0.6 : 1 }}>{g.name}</span>
              <button type="button" className="utility-chip" aria-label={`Remove ${g.name}`} onClick={() => setGroceries((curr) => curr.filter((i) => i.id !== g.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
