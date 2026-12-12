"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type Distraction = { id: string; note: string; category: "Phone" | "Social" | "Noise" | "Fatigue" | "Other"; loggedAt: string };
const STORAGE_KEY = "lycium-distraction-log-v1";

export function DistractionLogUtility() {
  const [items, setItems] = useState<Distraction[]>([]);
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<Distraction["category"]>("Phone");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw) as Distraction[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Optional */ }
  }, [items]);

  const counts = items.reduce<Record<string, number>>((acc, i) => {
    acc[i.category] = (acc[i.category] ?? 0) + 1;
    return acc;
  }, {});
  const topCategory = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="utility-chemistry">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!note.trim()) return;
          setItems((curr) => [{ id: `dl-${Date.now()}`, note: note.trim(), category, loggedAt: new Date().toISOString() }, ...curr]);
          setNote("");
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as Distraction["category"])}>
          <option value="Phone">Phone</option>
          <option value="Social">Social</option>
          <option value="Noise">Noise</option>
          <option value="Fatigue">Fatigue</option>
          <option value="Other">Other</option>
        </select>
        <input aria-label="Distraction note" placeholder="What pulled your focus?" value={note} onChange={(e) => setNote(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Log</button>
      </form>

      {topCategory && (
        <div className="utility-data-results">
          <div><span>Top distraction</span><strong>{topCategory[0]} ({topCategory[1]}×)</strong></div>
        </div>
      )}

      {items.length > 0 && (
        <div className="utility-list-card">
          {items.slice(0, 15).map((d) => (
            <div key={d.id} className="utility-list-row">
              <span><strong>[{d.category}]</strong> {d.note}</span>
              <button type="button" className="utility-chip" aria-label="Remove entry" onClick={() => setItems((curr) => curr.filter((i) => i.id !== d.id))}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
