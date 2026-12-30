"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import React, { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { captureRemoval, restoreRemovals, type RemovedRow } from "./localListUndo";
import "./studentUtilities.css";
import "./plannerEditing.css";

interface FamilyItem {
  id: string;
  title: string;
  assignee: string;
  category: "Schedule" | "Chore" | "Shopping" | "Note";
  done: boolean;
}

const STORAGE_KEY = "lycium_family_organizer_v1";

export function FamilyOrganizerUtility() {
  const [listQuery, setListQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<FamilyItem["category"] | "All">("All");
  const [status, setStatus] = useState("All");
  const [removed, setRemoved] = useState<RemovedRow<FamilyItem>[]>([]);
  const [items, setItems] = useState<FamilyItem[]>([
    { id: "1", title: "Grocery run", assignee: "Alex", category: "Shopping", done: false },
    { id: "2", title: "Soccer practice 4 PM", assignee: "Sam", category: "Schedule", done: false },
  ]);
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<FamilyItem | null>(null);
  const [category, setCategory] = useState<FamilyItem["category"]>("Schedule");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items, hydrated]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setItems((prev) => [
      { id: crypto.randomUUID(), title: title.trim(), assignee: assignee.trim() || "Anyone", category, done: false },
      ...prev,
    ]);
    setTitle("");
    setAssignee("");
  };

  const visible = items.filter(item => matchesUtilitySearch(listQuery, item.title, item.assignee, item.category) &&
    (categoryFilter === "All" || item.category === categoryFilter) &&
    (status === "All" || (status === "Complete" ? item.done : !item.done)));
  return (
    <div className="utility-chemistry family-organizer" inert={!hydrated}>
      <form onSubmit={addItem} className="flex flex-wrap gap-2">
        <input
          disabled={!hydrated}
          type="text"
          placeholder="Event, chore, or item..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="text"
          placeholder="Assignee (optional)"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          className="w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as FamilyItem["category"])}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="Schedule">Schedule</option>
          <option value="Chore">Chore</option>
          <option value="Shopping">Shopping</option>
          <option value="Note">Note</option>
        </select>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add
        </button>
      </form>

      <div className="space-y-2">
        <div className="utility-subgrid">
          <label className="utility-chem-field"><span>Category filter</span><select aria-label="Filter family category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value as typeof categoryFilter)}>{["All","Schedule","Chore","Shopping","Note"].map(option => <option key={option}>{option}</option>)}</select></label>
          <label className="utility-chem-field"><span>Completion filter</span><select aria-label="Filter family status" value={status} onChange={e => setStatus(e.target.value)}>{["All","Pending","Complete"].map(option => <option key={option}>{option}</option>)}</select></label>
        </div>
        <UtilityListSearch value={listQuery} onChange={setListQuery} count={visible.length} label="Family items search"/>
        {removed.length > 0 && <button type="button" className="utility-chip" onClick={() => { setItems(current => restoreRemovals(current, removed)); setRemoved([]); }}>Undo removed items ({removed.length})</button>}
        {!visible.length && <p>No matching family items.</p>}
          {visible.map((item) => (
          <div
            key={item.id}
            className="utility-list-row"
          >
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)))}
              />
              <span className={item.done ? "line-through text-slate-400" : "font-medium text-slate-900 dark:text-white"}>
                {item.title}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {item.category}
              </span>
              <span className="text-xs text-slate-500">· {item.assignee}</span>
            </label>
            <button type="button" className="utility-chip" aria-label={`Edit ${item.title}`} onClick={() => setEditing({ ...item })}><Pencil size={13}/></button>
            <button
              type="button"
              onClick={() => { setRemoved(current => [...current, captureRemoval(items, item)]); setItems(prev => prev.filter(x => x.id !== item.id)); if (editing?.id === item.id) setEditing(null); }}
              className="text-xs text-slate-400 hover:text-rose-500"
            >
              Remove
            </button>
            {editing?.id === item.id && <form className="planner-inline-edit" onSubmit={event => {
              event.preventDefault(); if (!editing.title.trim()) return;
              setItems(current => current.map(entry => entry.id === editing.id ? { ...entry, title: editing.title.trim(), assignee: editing.assignee.trim() || "Anyone", category: editing.category } : entry)); setEditing(null);
            }}><label>Title<input required value={editing.title} onChange={event => setEditing({ ...editing, title: event.target.value })}/></label>
              <label>Assignee<input value={editing.assignee} onChange={event => setEditing({ ...editing, assignee: event.target.value })}/></label>
              <label>Category<select value={editing.category} onChange={event => setEditing({ ...editing, category: event.target.value as FamilyItem["category"] })}>{["Schedule","Chore","Shopping","Note"].map(value => <option key={value}>{value}</option>)}</select></label>
              <button type="submit">Save item</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
            </form>}
          </div>
        ))}
      </div>
    </div>
  );
}
