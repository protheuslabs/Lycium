"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type Chore = { id: string; title: string; frequency: "Daily" | "Weekly" | "Monthly"; done: boolean };
const STORAGE_KEY = "lycium-chore-planner-v1";

export function ChorePlannerUtility() {
  const [chores, setChores] = useState<Chore[]>([
    { id: "c1", title: "Wash dishes", frequency: "Daily", done: false },
    { id: "c2", title: "Do laundry", frequency: "Weekly", done: false },
  ]);
  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState<Chore["frequency"]>("Weekly");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setChores(JSON.parse(raw) as Chore[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chores)); } catch { /* Optional */ }
  }, [chores]);

  return (
    <div className="utility-chemistry">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          setChores((curr) => [...curr, { id: `ch-${Date.now()}`, title: title.trim(), frequency, done: false }]);
          setTitle("");
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <input aria-label="Chore" placeholder="Add chore…" value={title} onChange={(e) => setTitle(e.target.value)} style={{ flex: 1 }} />
        <select aria-label="Frequency" value={frequency} onChange={(e) => setFrequency(e.target.value as Chore["frequency"])}>
          <option value="Daily">Daily</option>
          <option value="Weekly">Weekly</option>
          <option value="Monthly">Monthly</option>
        </select>
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-list-card">
        {chores.map((c) => (
          <div key={c.id} className="utility-list-row">
            <button type="button" className="utility-chip" aria-label={`Toggle ${c.title}`} onClick={() => setChores((curr) => curr.map((i) => (i.id === c.id ? { ...i, done: !i.done } : i)))}>
              <Check size={12} />
            </button>
            <span style={{ flex: 1, textDecoration: c.done ? "line-through" : undefined, opacity: c.done ? 0.6 : 1 }}>{c.title}</span>
            <small>{c.frequency}</small>
            <button type="button" className="utility-chip" aria-label={`Remove ${c.title}`} onClick={() => setChores((curr) => curr.filter((i) => i.id !== c.id))}>
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
