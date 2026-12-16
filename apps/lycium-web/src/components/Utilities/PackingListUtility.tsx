"use client";

import { useEffect, useState } from "react";
import { Check, Plus, RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./packingListRefinements.css";

type PackItem = { id: string; name: string; packed: boolean };
const TEMPLATES: Record<string, string[]> = {
  "Weekend Trip": ["Clothes (3 days)", "Toiletries", "Phone charger", "Shoes", "ID / Wallet"],
  "Campus Day": ["Laptop & charger", "Notebook & pens", "Water bottle", "Student ID", "Headphones"],
};
const STORAGE_KEY = "lycium-packing-list-v1";

export function PackingListUtility() {
  const [items, setItems] = useState<PackItem[]>([]);
  const [draft, setDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw) as PackItem[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Optional */ }
  }, [items, hydrated]);

  const addTemplate = (names: string[]) => {
    setItems((current) => {
      const existing = new Set(current.map((item) => item.name.trim().toLocaleLowerCase()));
      return [...current, ...names.filter((name) => !existing.has(name.toLocaleLowerCase())).map((name) => ({ id: crypto.randomUUID(), name, packed: false }))];
    });
  };

  const packedCount = items.filter((item) => item.packed).length;

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row">
        {Object.entries(TEMPLATES).map(([name, list]) => (
          <button key={name} type="button" className="utility-chip" onClick={() => addTemplate(list)}>
            Add {name} items
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          setItems((curr) => [...curr, { id: crypto.randomUUID(), name: draft.trim(), packed: false }]);
          setDraft("");
        }}
        className="utility-row-actions"
      >
        <input aria-label="Packing item" placeholder="Add item to pack…" value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      {items.length > 0 && (
        <section className="packing-checklist">
          <header className="packing-progress-header"><div><strong>Packing progress</strong><span>{packedCount} of {items.length} packed</span></div>
            <button type="button" className="utility-chip" onClick={() => setItems((curr) => curr.map((i) => ({ ...i, packed: false })))}>
              <RotateCcw size={12} /> Unpack all
            </button>
          </header>
          <div className="packing-progress-track" role="progressbar" aria-label="Packing progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={packedCount}><span style={{ width: `${items.length ? (packedCount / items.length) * 100 : 0}%` }} /></div>
          {items.map((item) => (
            <div key={item.id} className={`packing-item${item.packed ? " is-packed" : ""}`}>
              <button type="button" className="packing-toggle" aria-label={`Mark ${item.name} ${item.packed ? "not packed" : "packed"}`} aria-pressed={item.packed} onClick={() => setItems((curr) => curr.map((i) => (i.id === item.id ? { ...i, packed: !i.packed } : i)))}>
                <Check size={14} />
              </button>
              <span>{item.name}</span>
              <button type="button" className="packing-remove" aria-label={`Remove ${item.name}`} onClick={() => setItems((curr) => curr.filter((i) => i.id !== item.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
