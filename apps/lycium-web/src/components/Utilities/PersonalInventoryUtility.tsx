"use client";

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
  const [warrantyFilter, setWarrantyFilter] = useState("All");
  const [editValue, setEditValue] = useState("");
  const [error, setError] = useState("");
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

  const parseValue = (raw: string) => /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw.trim()) && Number.isSafeInteger(Math.round(Number(raw) * 100)) ? Number(raw) : null;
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

  const visible = items.filter(item => {
    const status = warrantyStatus(item.warrantyUntil);
    return matchesUtilitySearch(listQuery, item.name) && (warrantyFilter === "All" ||
      (warrantyFilter === "Expired" && status === "Expired") ||
      (warrantyFilter === "Expiring" && status?.startsWith("Expires")) ||
      (warrantyFilter === "No warranty" && !status) ||
      (warrantyFilter === "Later" && status?.startsWith("Warranty to")));
  });
  return (
    <div className="utility-chemistry" inert={!hydrated}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const amount = parseValue(value);
          if (!name.trim() || amount === null) { setError("Enter an item name and a valid non-negative value with up to two decimal places."); return; }
          setItems((curr) => [{ id: crypto.randomUUID(), name: name.trim(), value: amount, warrantyUntil }, ...curr]);
          setName(""); setWarrantyUntil(""); setError("");
        }}
        className="utility-subgrid"
      >
        <input disabled={!hydrated} aria-label="Item name" placeholder="Item (e.g. Laptop)" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="number" min={0} step="0.01" aria-label="Estimated value" value={value} onChange={(e) => setValue(e.target.value)} />
        <input type="date" aria-label="Warranty expiration" value={warrantyUntil} onChange={(e) => setWarrantyUntil(e.target.value)} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      {error && <p role="alert">{error}</p>}
      <section className="inventory-summary"><div><span>Tracked items</span><strong>{items.length}</strong></div><div><span>Estimated total value</span><strong>${totalValue.toFixed(2)}</strong></div><button type="button" className="utility-chip" onClick={exportInventory} disabled={!items.length}><Download size={14} /> Export CSV</button></section>

      {items.length > 0 && (
        <section className="inventory-ledger">
          <h3>Items <span>{items.length}</span></h3>
          <label className="utility-chem-field"><span>Warranty status</span><select aria-label="Warranty status filter" value={warrantyFilter} onChange={e => setWarrantyFilter(e.target.value)}>{["All","Expiring","Expired","Later","No warranty"].map(option => <option key={option}>{option}</option>)}</select></label>
          <UtilityListSearch value={listQuery} onChange={setListQuery} count={visible.length} label="Inventory items search"/>
          {!visible.length && <p>No matching inventory items.</p>}
          {visible.map((item) => (
            <div key={item.id} className="utility-list-row">
              <span>
                <strong>{item.name}</strong>{warrantyStatus(item.warrantyUntil) && <small className={warrantyStatus(item.warrantyUntil) === "Expired" ? "is-expired" : warrantyStatus(item.warrantyUntil)?.startsWith("Expires") ? "is-expiring" : ""}>{warrantyStatus(item.warrantyUntil)}</small>}
              </span>
              <small>${item.value.toFixed(2)}</small>
              <button type="button" className="utility-chip" aria-label={`Edit ${item.name}`} onClick={() => { setEditing({ ...item }); setEditValue(String(item.value)); setError(""); }}><Pencil size={13}/></button>
              <button type="button" className="utility-chip" aria-label={`Remove ${item.name}`} onClick={() => setItems((curr) => curr.filter((i) => i.id !== item.id))}>
                <Trash2 size={12} />
              </button>
              {editing?.id === item.id && <form className="planner-inline-edit" onSubmit={event => {
                event.preventDefault(); const amount = parseValue(editValue);
                if (!editing.name.trim() || amount === null) { setError("Enter an item name and a valid non-negative value with up to two decimal places."); return; }
                setItems(current => current.map(entry => entry.id === editing.id ? { ...editing, name: editing.name.trim(), value: amount } : entry)); setEditing(null); setError("");
              }}><label>Item name<input required value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
                <label>Value<input required type="number" min={0} step=".01" value={editValue} onChange={event => setEditValue(event.target.value)}/></label>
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
