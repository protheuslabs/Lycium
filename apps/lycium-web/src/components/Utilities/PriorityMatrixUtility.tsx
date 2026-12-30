"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import { restoreBusinessRecord } from "./dec30BusinessModel";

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
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState("");
  const [quadrant, setQuadrant] = useState<QuadrantId>("do");
  const [showCompleted, setShowCompleted] = useState(true);
  const [removed, setRemoved] = useState<MatrixTask[]>([]);
  const [deleted, setDeleted] = useState<{ item: MatrixTask; index: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const completedCount = tasks.filter((task) => task.done).length;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setTasks(JSON.parse(raw) as MatrixTask[]);
    } catch { /* Optional */ }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch { /* Optional */ }
  }, [tasks, loaded]);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setTasks((curr) => [...curr, { id: crypto.randomUUID(), title: draft.trim(), quadrant, done: false }]);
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

      <div className="priority-matrix-summary" aria-label="Task summary">
        <span><strong>{tasks.length - completedCount}</strong> open</span>
        <span><strong>{completedCount}</strong> completed</span>
        {QUADRANTS.map(q => <span key={q.id}>{q.title} · {tasks.filter(t => t.quadrant === q.id && !t.done).length} open</span>)}
        <label className="utility-inline-check"><input type="checkbox" checked={showCompleted} onChange={event => setShowCompleted(event.target.checked)}/> Show completed</label>
        <button type="button" className="utility-chip" disabled={!completedCount} onClick={() => { setRemoved(previous => [...previous, ...tasks.filter(task => task.done && !previous.some(item => item.id === task.id))]); setTasks(current => current.filter(task => !task.done)); }}>Clear completed</button>
        {deleted && <button type="button" className="utility-chip" onClick={() => { setTasks(current => restoreBusinessRecord(current, deleted)); setDeleted(null); }}>Undo delete</button>}
        {removed.length > 0 && <button type="button" className="utility-chip" onClick={() => { setTasks(current => [...current, ...removed.filter(task => !current.some(item => item.id === task.id))]); setRemoved([]); }}>Undo clear</button>}
      </div>

      <div className="utility-subgrid priority-matrix-grid">
        {QUADRANTS.map((q) => {
          const items = tasks.filter((t) => t.quadrant === q.id && (showCompleted || !t.done));
          return (
            <section key={q.id} className="priority-matrix-quadrant" data-quadrant={q.id} aria-labelledby={`priority-heading-${q.id}`}>
              <header className="priority-matrix-quadrant-heading">
                <div><h3 id={`priority-heading-${q.id}`}>{q.title}</h3><p>{q.subtitle}</p></div>
                <span className="priority-matrix-count" aria-label={`${items.filter((item) => !item.done).length} open tasks`}>
                  {items.filter((item) => !item.done).length}
                </span>
              </header>
              {items.length === 0 ? (
                <p className="priority-matrix-empty">Nothing here yet</p>
              ) : (
                items.map((t) => (
                  <div key={t.id} className={`priority-matrix-task${t.done ? " is-complete" : ""}`}>
                    <button
                      type="button"
                      className="priority-matrix-complete"
                      aria-label={`Toggle ${t.title}`}
                      aria-pressed={t.done}
                      onClick={() => setTasks((curr) => curr.map((i) => (i.id === t.id ? { ...i, done: !i.done } : i)))}
                    >
                      <Check size={12} />
                    </button>
                    <span className="priority-matrix-task-title">{t.title} {editingId !== t.id && <button type="button" className="utility-chip" aria-label={`Rename ${t.title}`} onClick={() => { setEditingId(t.id); setEditName(t.title); }}>Edit</button>}</span>
                    <label className="priority-matrix-move">
                      <span className="sr-only">Move {t.title} to quadrant</span>
                      <select aria-label={`Move ${t.title} to quadrant`} value={t.quadrant} onChange={(event) => setTasks((curr) => curr.map((item) => item.id === t.id ? { ...item, quadrant: event.target.value as QuadrantId } : item))}>
                        {QUADRANTS.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="priority-matrix-delete"
                      aria-label={`Delete ${t.title}`}
                      onClick={() => { setDeleted({ item: t, index: tasks.findIndex(item => item.id === t.id) }); setTasks(curr => curr.filter(i => i.id !== t.id)); if (editingId === t.id) setEditingId(null); }}
                    >
                      <Trash2 size={12} />
                    </button>
                    {editingId === t.id && <form className="utility-row-actions" style={{ gridColumn: "1 / -1", minWidth: 0 }} onSubmit={event => { event.preventDefault(); if (!editName.trim()) return; setTasks(curr => curr.map(item => item.id === t.id ? { ...item, title: editName.trim() } : item)); setEditingId(null); }}>
                      <input style={{ minWidth: 0, flex: "1 1 100%" }} aria-label="Edit priority task" autoFocus value={editName} onChange={event => setEditName(event.target.value)} onKeyDown={event => { if (event.key === "Escape") setEditingId(null); }}/>
                      <button type="submit" className="utility-chip" disabled={!editName.trim()}>Save</button>
                      <button type="button" className="utility-chip" onClick={() => setEditingId(null)}>Cancel</button>
                    </form>}
                  </div>
                ))
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
