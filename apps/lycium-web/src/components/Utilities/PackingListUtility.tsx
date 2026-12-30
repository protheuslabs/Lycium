"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import { useEffect, useState } from "react";
import { Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { captureRemoval, restoreRemoval, type RemovedRow } from "./localListUndo";
import "./studentUtilities.css";
import "./packingListRefinements.css";
import "./plannerEditing.css";

type PackItem = { id: string; name: string; packed: boolean };
const TEMPLATES: Record<string, string[]> = {
  "Weekend Trip": ["Clothes (3 days)", "Toiletries", "Phone charger", "Shoes", "ID / Wallet"],
  "Campus Day": ["Laptop & charger", "Notebook & pens", "Water bottle", "Student ID", "Headphones"],
};
const STORAGE_KEY = "lycium-packing-list-v1";

export function PackingListUtility() {
  const [listQuery, setListQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [removed, setRemoved] = useState<RemovedRow<PackItem> | null>(null);
  const [resetIds, setResetIds] = useState<string[]>([]);
  const [items, setItems] = useState<PackItem[]>([]);
  const [draft, setDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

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
  const visible = items.filter(item => matchesUtilitySearch(listQuery, item.name) && (status === "All" || (status === "Packed" ? item.packed : !item.packed)));

  return (
    <div className="utility-chemistry" inert={!hydrated}>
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
        <input disabled={!hydrated} aria-label="Packing item" placeholder="Add item to pack…" value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1 }} />
        <button disabled={!hydrated} type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      {removed && <button type="button" className="utility-chip" onClick={() => { setItems(current => restoreRemoval(current, removed)); setRemoved(null); }}>Undo removal of {removed.item.name}</button>}
      {items.length > 0 && (
        <section className="packing-checklist">
          <header className="packing-progress-header"><div><strong>Packing progress</strong><span>{packedCount} of {items.length} packed</span></div>
            <button type="button" className="utility-chip" onClick={() => { setResetIds(current => [...new Set([...current, ...items.filter(item => item.packed).map(item => item.id)])]); setItems(curr => curr.map(i => ({ ...i, packed: false }))); }} disabled={!packedCount}>
              <RotateCcw size={12} /> Unpack all
            </button>
          </header>
          <div className="packing-progress-track" role="progressbar" aria-label="Packing progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={packedCount}><span style={{ width: `${items.length ? (packedCount / items.length) * 100 : 0}%` }} /></div>
          {resetIds.length > 0 && <button type="button" className="utility-chip" onClick={() => { setItems(current => current.map(item => resetIds.includes(item.id) ? { ...item, packed: true } : item)); setResetIds([]); }}>Undo unpack all</button>}
          <label className="utility-chem-field"><span>Show items</span><select aria-label="Packing status filter" value={status} onChange={e => setStatus(e.target.value)}>{["All","Unpacked","Packed"].map(option => <option key={option}>{option}</option>)}</select></label>
          <UtilityListSearch value={listQuery} onChange={setListQuery} count={visible.length} label="Packing items search"/>
          {!visible.length && <p>No matching packing items.</p>}
          {visible.map((item) => (
            <div key={item.id} className={`packing-item${item.packed ? " is-packed" : ""}`}>
              <button type="button" className="packing-toggle" aria-label={`Mark ${item.name} ${item.packed ? "not packed" : "packed"}`} aria-pressed={item.packed} onClick={() => { setResetIds(current => current.filter(id => id !== item.id)); setItems(curr => curr.map(i => i.id === item.id ? { ...i, packed: !i.packed } : i)); }}>
                <Check size={14} />
              </button>
              <span>{item.name}</span>
              <button type="button" className="packing-remove" aria-label={`Edit ${item.name}`} onClick={() => setEditing({ id: item.id, name: item.name })}><Pencil size={12}/></button>
              <button type="button" className="packing-remove" aria-label={`Remove ${item.name}`} onClick={() => { setRemoved(captureRemoval(items, item)); setItems(curr => curr.filter(i => i.id !== item.id)); setResetIds(current => current.filter(id => id !== item.id)); if (editing?.id === item.id) setEditing(null); }}>
                <Trash2 size={12} />
              </button>
              {editing?.id === item.id && <form className="planner-inline-edit" onSubmit={event => { event.preventDefault(); const name = editing.name.trim(); if (!name) return; setItems(current => current.map(entry => entry.id === item.id ? { ...entry, name } : entry)); setEditing(null); }}><label>Item name<input required maxLength={100} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label><button type="submit">Save item</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></form>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
