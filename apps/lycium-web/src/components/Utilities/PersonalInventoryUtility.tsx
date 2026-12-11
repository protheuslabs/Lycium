"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type InventoryItem = { id: string; name: string; value: number; warrantyUntil: string };
const STORAGE_KEY = "lycium-personal-inventory-v1";

export function PersonalInventoryUtility() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [name, setName] = useState("");
  const [value, setValue] = useState("100");
  const [warrantyUntil, setWarrantyUntil] = useState("");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw) as InventoryItem[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Optional */ }
  }, [items]);

  const totalValue = items.reduce((s, i) => s + i.value, 0);

  return (
    <div className="utility-chemistry">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setItems((curr) => [{ id: `inv-${Date.now()}`, name: name.trim(), value: Math.max(0, Number(value) || 0), warrantyUntil }, ...curr]);
          setName("");
        }}
        className="utility-subgrid"
      >
        <input aria-label="Item name" placeholder="Item (e.g. Laptop)" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="number" min={0} aria-label="Estimated value" value={value} onChange={(e) => setValue(e.target.value)} />
        <input type="date" aria-label="Warranty expiration" value={warrantyUntil} onChange={(e) => setWarrantyUntil(e.target.value)} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-data-results">
        <div><span>Total tracked value</span><strong>${totalValue.toFixed(2)} ({items.length} items)</strong></div>
      </div>

      {items.length > 0 && (
        <div className="utility-list-card">
          {items.map((item) => (
            <div key={item.id} className="utility-list-row">
              <span style={{ flex: 1 }}>
                <strong>{item.name}</strong>{item.warrantyUntil ? ` · warranty ${item.warrantyUntil}` : ""}
              </span>
              <small>${item.value.toFixed(2)}</small>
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
