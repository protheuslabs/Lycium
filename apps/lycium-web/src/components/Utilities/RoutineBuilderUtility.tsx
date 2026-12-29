"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./routineBuilderRefinements.css";
import "./plannerEditing.css";

type RoutineStep = { id: string; title: string; minutes: number; done: boolean };
const STORAGE_KEY = "lycium-routine-builder-v1";

export function RoutineBuilderUtility() {
  const [steps, setSteps] = useState<RoutineStep[]>([
    { id: "r1", title: "Review today's goals", minutes: 5, done: false },
    { id: "r2", title: "25m Deep Study Block", minutes: 25, done: false },
  ]);
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("10");
  const [hydrated, setHydrated] = useState(false);
  const [resetIds, setResetIds] = useState<string[]>([]);
  const [deleted, setDeleted] = useState<{ step: RoutineStep; index: number } | null>(null);
  const [editing, setEditing] = useState<RoutineStep | null>(null);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setSteps(JSON.parse(raw) as RoutineStep[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(steps)); } catch { /* Optional */ }
  }, [steps, hydrated]);

  const totalMin = steps.reduce((sum, s) => sum + s.minutes, 0);
  const doneCount = steps.filter((step) => step.done).length;
  const moveStep = (id: string, direction: -1 | 1) => setSteps((current) => {
    const index = current.findIndex((step) => step.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return current;
    const next = [...current];
    [next[index], next[target]] = [next[target]!, next[index]!];
    return next;
  });

  return (
    <div className="utility-chemistry" inert={!hydrated}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !Number.isSafeInteger(Number(minutes)) || Number(minutes) < 1) return;
          setSteps((curr) => [...curr, { id: crypto.randomUUID(), title: title.trim(), minutes: Number(minutes), done: false }]);
          setTitle("");
        }}
        className="utility-row-actions routine-builder-form"
        style={{ flexWrap: "wrap" }}
      >
        <input disabled={!hydrated} aria-label="Routine step" placeholder="Add routine step…" value={title} onChange={(e) => setTitle(e.target.value)} style={{ flex: 1 }} />
        <input type="number" min={1} step={1} required aria-label="Minutes" value={minutes} onChange={(e) => setMinutes(e.target.value)} style={{ width: 68 }} />
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <section className="routine-summary"><div><span>Routine duration</span><strong>{totalMin} min</strong></div><div><span>Time remaining</span><strong>{steps.filter(step => !step.done).reduce((sum, step) => sum + step.minutes, 0)} min left</strong></div><div><span>Steps complete</span><strong>{doneCount} / {steps.length}</strong></div><div className="routine-progress" role="progressbar" aria-label="Routine completion" aria-valuemin={0} aria-valuemax={steps.length || 1} aria-valuenow={doneCount}><span style={{ width: `${steps.length ? (doneCount / steps.length) * 100 : 0}%` }} /></div><button type="button" className="utility-chip" onClick={() => { setResetIds(current => [...new Set([...current, ...steps.filter(step => step.done).map(step => step.id)])]); setSteps(curr => curr.map(s => ({ ...s, done: false }))); }} disabled={!doneCount}>
          <RotateCcw size={12} /> Reset
        </button>
      </section>

      {resetIds.length > 0 && <button type="button" className="utility-chip" onClick={() => { setSteps(current => current.map(step => resetIds.includes(step.id) ? { ...step, done: true } : step)); setResetIds([]); }}>Undo reset</button>}
      {deleted && <button type="button" className="utility-chip" onClick={() => { setSteps(current => { const next = [...current]; next.splice(Math.min(deleted.index, next.length), 0, deleted.step); return next; }); setDeleted(null); }}>Undo removal of {deleted.step.title}</button>}
      <section className="routine-steps" aria-label="Routine steps">
        {steps.map((s, index) => (
          <article key={s.id} className={`routine-step${s.done ? " is-done" : ""}`}>
            <span className="routine-step-index">{index + 1}</span>
            <button type="button" className="routine-check" aria-label={`Mark ${s.title} ${s.done ? "incomplete" : "complete"}`} aria-pressed={s.done} onClick={() => { setResetIds(current => current.filter(id => id !== s.id)); setSteps(curr => curr.map(i => i.id === s.id ? { ...i, done: !i.done } : i)); }}>
              <Check size={12} />
            </button>
            <span className="routine-step-title">{s.title}</span>
            <small>{s.minutes} min</small>
            <div className="routine-step-actions"><button type="button" className="routine-order" aria-label={`Edit ${s.title}`} onClick={() => setEditing({ ...s })}><Pencil size={13}/></button><button type="button" className="routine-order" aria-label={`Move ${s.title} up`} disabled={index === 0} onClick={() => moveStep(s.id, -1)}><ArrowUp size={14} /></button><button type="button" className="routine-order" aria-label={`Move ${s.title} down`} disabled={index === steps.length - 1} onClick={() => moveStep(s.id, 1)}><ArrowDown size={14} /></button>
            <button type="button" className="routine-remove" aria-label={`Remove ${s.title}`} onClick={() => { setDeleted({ step: s, index }); if (editing?.id === s.id) setEditing(null); setSteps(curr => curr.filter(i => i.id !== s.id)); }}>
              <Trash2 size={12} />
            </button></div>
            {editing?.id === s.id && <form className="planner-inline-edit" onSubmit={event => {
              event.preventDefault(); if (!editing.title.trim() || !Number.isSafeInteger(editing.minutes) || editing.minutes < 1) return;
              setSteps(current => current.map(step => step.id === editing.id ? { ...step, title: editing.title.trim(), minutes: editing.minutes } : step)); setEditing(null);
            }}><label>Step title<input required value={editing.title} onChange={event => setEditing({ ...editing, title: event.target.value })}/></label>
              <label>Minutes<input required type="number" min={1} step={1} value={editing.minutes} onChange={event => setEditing({ ...editing, minutes: Number(event.target.value) })}/></label>
              <button type="submit">Save step</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
            </form>}
          </article>
        ))}
      </section>
    </div>
  );
}
