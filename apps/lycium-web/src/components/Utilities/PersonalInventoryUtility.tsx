"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import { useEffect, useState } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./personalInventoryRefinements.css";
import "./plannerEditing.css";

type InventoryItem = { id: string; name: string; value: number; warrantyUntil: string };
const STORAGE_KEY = "lycium-personal-inventory-v1";

export function PersonalInventoryUtility() {
  const [listQuery, setListQuery] = useState("");
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [name, setName] = useState("");
  const [value, setValue] = useState("100");
  const [warrantyUntil, setWarrantyUntil] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw) as InventoryItem[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Optional */ }
  }, [items, hydrated]);

  const totalValue = items.reduce((s, i) => s + i.value, 0);
  const exportInventory = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Item", "Estimated value", "Warranty expiration"], ...items.map((item) => [item.name, item.value.toFixed(2), item.warrantyUntil || ""])];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lycium-personal-inventory.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const warrantyStatus = (date: string) => {
    if (!date) return null;
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const remainingDays = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${todayIso}T00:00:00Z`)) / 86_400_000);
    if (!Number.isFinite(remainingDays)) return null;
    if (remainingDays < 0) return "Expired";
    if (remainingDays <= 30) return remainingDays === 0 ? "Expires today" : `Expires in ${remainingDays} days`;
    return `Warranty to ${date}`;
  };

  return (
    <div className="utility-chemistry" inert={!hydrated}>
      <div className="utility-row-actions"><UtilityCopyButton label="Copy warranty list" text={items.filter(i => i.warrantyUntil).sort((a, b) => a.warrantyUntil.localeCompare(b.warrantyUntil)).map(i => `${i.warrantyUntil} · ${i.name}`).join("\n")}/></div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setItems((curr) => [{ id: crypto.randomUUID(), name: name.trim(), value: Math.max(0, Number(value) || 0), warrantyUntil }, ...curr]);
          setName("");
        }}
        className="utility-subgrid"
      >
        <input disabled={!hydrated} aria-label="Item name" placeholder="Item (e.g. Laptop)" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="number" min={0} aria-label="Estimated value" value={value} onChange={(e) => setValue(e.target.value)} />
        <input type="date" aria-label="Warranty expiration" value={warrantyUntil} onChange={(e) => setWarrantyUntil(e.target.value)} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <section className="inventory-summary"><div><span>Tracked items</span><strong>{items.length}</strong></div><div><span>Estimated total value</span><strong>${totalValue.toFixed(2)}</strong></div><button type="button" className="utility-chip" onClick={exportInventory} disabled={!items.length}><Download size={14} /> Export CSV</button></section>

      {items.length > 0 && (
        <section className="inventory-ledger">
          <h3>Items <span>{items.length}</span></h3>
          <UtilityListSearch value={listQuery} onChange={setListQuery} count={items.filter(item => matchesUtilitySearch(listQuery, item.name)).length} label="Inventory items search"/>
          {items.filter(item => matchesUtilitySearch(listQuery, item.name)).map((item) => (
            <div key={item.id} className="utility-list-row">
              <span>
                <strong>{item.name}</strong>{warrantyStatus(item.warrantyUntil) && <small className={warrantyStatus(item.warrantyUntil) === "Expired" ? "is-expired" : warrantyStatus(item.warrantyUntil)?.startsWith("Expires") ? "is-expiring" : ""}>{warrantyStatus(item.warrantyUntil)}</small>}
              </span>
              <small>${item.value.toFixed(2)}</small>
              <button type="button" className="utility-chip" aria-label={`Edit ${item.name}`} onClick={() => setEditing({ ...item })}><Pencil size={13}/></button>
              <button type="button" className="utility-chip" aria-label={`Remove ${item.name}`} onClick={() => setItems((curr) => curr.filter((i) => i.id !== item.id))}>
                <Trash2 size={12} />
              </button>
              {editing?.id === item.id && <form className="planner-inline-edit" onSubmit={event => {
                event.preventDefault(); if (!editing.name.trim() || !Number.isFinite(editing.value) || editing.value < 0) return;
                setItems(current => current.map(entry => entry.id === editing.id ? { ...editing, name: editing.name.trim() } : entry)); setEditing(null);
              }}><label>Item name<input required value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
                <label>Value<input required type="number" min={0} step=".01" value={editing.value} onChange={event => setEditing({ ...editing, value: Number(event.target.value) })}/></label>
                <label>Warranty expiration<input type="date" value={editing.warrantyUntil} onChange={event => setEditing({ ...editing, warrantyUntil: event.target.value })}/></label>
                <button type="submit">Save item</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
              </form>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
