"use client";

import { useEffect, useState } from "react";
import { Check, Plus, RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type PackItem = { id: string; name: string; packed: boolean };
const TEMPLATES: Record<string, string[]> = {
  "Weekend Trip": ["Clothes (3 days)", "Toiletries", "Phone charger", "Shoes", "ID / Wallet"],
  "Campus Day": ["Laptop & charger", "Notebook & pens", "Water bottle", "Student ID", "Headphones"],
};
const STORAGE_KEY = "lycium-packing-list-v1";

export function PackingListUtility() {
  const [items, setItems] = useState<PackItem[]>([]);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw) as PackItem[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Optional */ }
  }, [items]);

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row">
        {Object.entries(TEMPLATES).map(([name, list]) => (
          <button key={name} type="button" className="utility-chip" onClick={() => setItems(list.map((n, i) => ({ id: `pk-${Date.now()}-${i}`, name: n, packed: false })))}>
            {name}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          setItems((curr) => [...curr, { id: `pk-${Date.now()}`, name: draft.trim(), packed: false }]);
          setDraft("");
        }}
        className="utility-row-actions"
      >
        <input aria-label="Packing item" placeholder="Add item to pack…" value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      {items.length > 0 && (
        <div className="utility-list-card">
          <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
            <small>{items.filter((i) => i.packed).length} / {items.length} packed</small>
            <button type="button" className="utility-chip" onClick={() => setItems((curr) => curr.map((i) => ({ ...i, packed: false })))}>
              <RotateCcw size={12} /> Unpack all
            </button>
          </div>
          {items.map((item) => (
            <div key={item.id} className="utility-list-row">
              <button type="button" className="utility-chip" aria-label={`Toggle ${item.name}`} onClick={() => setItems((curr) => curr.map((i) => (i.id === item.id ? { ...i, packed: !i.packed } : i)))}>
                <Check size={12} />
              </button>
              <span style={{ flex: 1, textDecoration: item.packed ? "line-through" : undefined, opacity: item.packed ? 0.6 : 1 }}>{item.name}</span>
              <button type="button" className="utility-chip" aria-label={`Remove ${item.name}`} onClick={() => setItems((curr) => curr.filter((i) => i.id !== item.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
