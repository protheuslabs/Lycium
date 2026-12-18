"use client";

import { UtilitySnapshot } from "./UtilitySnapshot";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import { useEffect, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { editChore, type Chore } from "./plannerEdits";
import "./studentUtilities.css";
import "./chorePlannerRefinements.css";
import "./plannerEditing.css";

const STORAGE_KEY = "lycium-chore-planner-v1";

export function ChorePlannerUtility() {
  const [listQuery, setListQuery] = useState("");
  const [chores, setChores] = useState<Chore[]>([
    { id: "c1", title: "Wash dishes", frequency: "Daily", done: false },
    { id: "c2", title: "Do laundry", frequency: "Weekly", done: false },
  ]);
  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState<Chore["frequency"]>("Weekly");
  const [filter, setFilter] = useState<Chore["frequency"] | "All">("All");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<Chore | null>(null);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setChores(JSON.parse(raw) as Chore[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chores)); } catch { /* Optional */ }
  }, [chores, hydrated]);

  const doneCount = chores.filter((chore) => chore.done).length;
  const visibleChores = filter === "All" ? chores : chores.filter((chore) => chore.frequency === filter);

  return (
    <div className="utility-chemistry" inert={!hydrated} aria-busy={!hydrated}>
      <UtilitySnapshot title="Remaining chores" lines={chores.filter(c => !c.done).map(c => `${c.frequency} · ${c.title}`)}/>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          setChores((curr) => [...curr, { id: crypto.randomUUID(), title: title.trim(), frequency, done: false }]);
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

      <section className="chore-list">
        <header><div><h3>Chore checklist</h3><span>{doneCount} of {chores.length} complete</span></div><button type="button" className="utility-chip" onClick={() => setChores((curr) => curr.map((chore) => ({ ...chore, done: false })))} disabled={!doneCount}>Reset completed</button></header>
        <div className="chore-progress" role="progressbar" aria-label="Chores completed" aria-valuemin={0} aria-valuemax={chores.length || 1} aria-valuenow={doneCount}><span style={{ width: `${chores.length ? (doneCount / chores.length) * 100 : 0}%` }} /></div>
        <div className="utility-chip-row" role="group" aria-label="Filter chores by frequency">{(["All", "Daily", "Weekly", "Monthly"] as const).map((value) => <button key={value} type="button" className="utility-chip" aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}{value === "All" ? ` · ${chores.length}` : ` · ${chores.filter((chore) => chore.frequency === value).length}`}</button>)}</div>
        <UtilityListSearch value={listQuery} onChange={setListQuery} count={visibleChores.filter(item => matchesUtilitySearch(listQuery, item.title, item.frequency)).length} label="Chores search"/>
          {visibleChores.filter(item => matchesUtilitySearch(listQuery, item.title, item.frequency)).map((c) => (
          <div key={c.id} className={`utility-list-row chore-row${c.done ? " is-done" : ""}`}>
            <button type="button" className="chore-toggle" aria-label={`Mark ${c.title} ${c.done ? "incomplete" : "complete"}`} aria-pressed={c.done} onClick={() => setChores((curr) => curr.map((i) => (i.id === c.id ? { ...i, done: !i.done } : i)))}>
              <Check size={12} />
            </button>
            <span style={{ flex: 1, textDecoration: c.done ? "line-through" : undefined, opacity: c.done ? 0.6 : 1 }}>{c.title}</span>
            <small>{c.frequency}</small>
            <button type="button" className="utility-chip" aria-label={`Edit ${c.title}`} onClick={() => setEditing({ ...c })}><Pencil size={12}/></button>
            <button type="button" className="utility-chip" aria-label={`Remove ${c.title}`} onClick={() => setChores((curr) => curr.filter((i) => i.id !== c.id))}>
              <Trash2 size={12} />
            </button>
            {editing?.id === c.id && <form className="planner-inline-edit" onSubmit={event => {
              event.preventDefault();
              const next = editChore(chores, c.id, editing.title, editing.frequency);
              if (next !== chores) { setChores(next); setEditing(null); }
            }}>
              <label>Chore name<input value={editing.title} onChange={event => setEditing({ ...editing, title: event.target.value })} required maxLength={100}/></label>
              <label>Frequency<select value={editing.frequency} onChange={event => setEditing({ ...editing, frequency: event.target.value as Chore["frequency"] })}>
                <option>Daily</option><option>Weekly</option><option>Monthly</option>
              </select></label>
              <button type="submit">Save chore</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
            </form>}
          </div>
        ))}
      </section>
    </div>
  );
}
