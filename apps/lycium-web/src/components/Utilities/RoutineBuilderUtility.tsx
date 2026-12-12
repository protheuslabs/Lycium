"use client";

import { useEffect, useState } from "react";
import { Check, Plus, RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type RoutineStep = { id: string; title: string; minutes: number; done: boolean };
const STORAGE_KEY = "lycium-routine-builder-v1";

export function RoutineBuilderUtility() {
  const [steps, setSteps] = useState<RoutineStep[]>([
    { id: "r1", title: "Review today's goals", minutes: 5, done: false },
    { id: "r2", title: "25m Deep Study Block", minutes: 25, done: false },
  ]);
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("10");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setSteps(JSON.parse(raw) as RoutineStep[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(steps)); } catch { /* Optional */ }
  }, [steps]);

  const totalMin = steps.reduce((sum, s) => sum + s.minutes, 0);

  return (
    <div className="utility-chemistry">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          setSteps((curr) => [...curr, { id: `rs-${Date.now()}`, title: title.trim(), minutes: Math.max(1, Number(minutes) || 5), done: false }]);
          setTitle("");
        }}
        className="utility-row-actions"
        style={{ flexWrap: "wrap" }}
      >
        <input aria-label="Routine step" placeholder="Add routine step…" value={title} onChange={(e) => setTitle(e.target.value)} style={{ flex: 1 }} />
        <input type="number" min={1} aria-label="Minutes" value={minutes} onChange={(e) => setMinutes(e.target.value)} style={{ width: 68 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-row-actions" style={{ justifyContent: "space-between" }}>
        <small>Total routine time: <strong>{totalMin} min</strong></small>
        <button type="button" className="utility-chip" onClick={() => setSteps((curr) => curr.map((s) => ({ ...s, done: false })))}>
          <RotateCcw size={12} /> Reset
        </button>
      </div>

      <div className="utility-list-card">
        {steps.map((s) => (
          <div key={s.id} className="utility-list-row">
            <button type="button" className="utility-chip" aria-label={`Toggle ${s.title}`} onClick={() => setSteps((curr) => curr.map((i) => (i.id === s.id ? { ...i, done: !i.done } : i)))}>
              <Check size={12} />
            </button>
            <span style={{ flex: 1, textDecoration: s.done ? "line-through" : undefined, opacity: s.done ? 0.6 : 1 }}>{s.title}</span>
            <small>{s.minutes}m</small>
            <button type="button" className="utility-chip" aria-label={`Remove ${s.title}`} onClick={() => setSteps((curr) => curr.filter((i) => i.id !== s.id))}>
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
