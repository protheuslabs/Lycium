"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type QuadrantId = "do" | "schedule" | "delegate" | "eliminate";
type MatrixTask = { id: string; title: string; quadrant: QuadrantId; done: boolean };

const QUADRANTS: Array<{ id: QuadrantId; title: string; subtitle: string }> = [
  { id: "do", title: "Do First", subtitle: "Urgent & Important" },
  { id: "schedule", title: "Schedule", subtitle: "Not Urgent & Important" },
  { id: "delegate", title: "Delegate", subtitle: "Urgent & Not Important" },
  { id: "eliminate", title: "Eliminate", subtitle: "Not Urgent & Not Important" },
];

const STORAGE_KEY = "lycium-priority-matrix-v1";

export function PriorityMatrixUtility() {
  const [tasks, setTasks] = useState<MatrixTask[]>([]);
  const [draft, setDraft] = useState("");
  const [quadrant, setQuadrant] = useState<QuadrantId>("do");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setTasks(JSON.parse(raw) as MatrixTask[]);
    } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch { /* Optional */ }
  }, [tasks]);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setTasks((curr) => [...curr, { id: `pm-${Date.now()}`, title: draft.trim(), quadrant, done: false }]);
    setDraft("");
  };

  return (
    <div className="utility-chemistry">
      <form onSubmit={addTask} className="utility-row-actions">
        <input
          aria-label="New priority task"
          placeholder="Add a task…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          style={{ flex: 1 }}
        />
        <select aria-label="Quadrant" value={quadrant} onChange={(e) => setQuadrant(e.target.value as QuadrantId)}>
          {QUADRANTS.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
        </select>
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-subgrid">
        {QUADRANTS.map((q) => {
          const items = tasks.filter((t) => t.quadrant === q.id);
          return (
            <div key={q.id} className="utility-list-card">
              <strong style={{ fontSize: "0.88rem" }}>{q.title}</strong>
              <small style={{ color: "var(--lycium-color-text-muted)", marginBottom: 6 }}>{q.subtitle}</small>
              {items.length === 0 ? (
                <small style={{ opacity: 0.6 }}>No tasks</small>
              ) : (
                items.map((t) => (
                  <div key={t.id} className="utility-list-row">
                    <button
                      type="button"
                      className="utility-chip"
                      aria-label={`Toggle ${t.title}`}
                      onClick={() => setTasks((curr) => curr.map((i) => (i.id === t.id ? { ...i, done: !i.done } : i)))}
                    >
                      <Check size={12} />
                    </button>
                    <span style={{ flex: 1, textDecoration: t.done ? "line-through" : undefined, opacity: t.done ? 0.6 : 1 }}>{t.title}</span>
                    <button
                      type="button"
                      className="utility-chip"
                      aria-label={`Delete ${t.title}`}
                      onClick={() => setTasks((curr) => curr.filter((i) => i.id !== t.id))}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
