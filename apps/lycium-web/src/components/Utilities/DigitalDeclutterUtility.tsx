"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import React, { useEffect, useState } from "react";
import { captureRemoval, restoreRemovals, type RemovedRow } from "./localListUndo";
import { checklistCsv, downloadChecklistCsv } from "./dec31LifeModel";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./digitalDeclutterRefinements.css";
import "./plannerEditing.css";

interface DeclutterTask {
  id: string;
  area: string;
  task: string;
  done: boolean;
}

const DEFAULT_TASKS: DeclutterTask[] = [
  { id: "1", area: "Email Inbox", task: "Archive or delete old promotional emails & unsubscribe from 5 lists", done: false },
  { id: "2", area: "Downloads Folder", task: "Delete old installers, duplicates, and temporary PDFs", done: false },
  { id: "3", area: "Browser Tabs", task: "Bookmark reference tabs and close unused windows", done: false },
  { id: "4", area: "Desktop & Cloud", task: "Move loose screenshots into organized folders", done: false },
  { id: "5", area: "Phone Apps", task: "Uninstall unused apps and disable non-essential notifications", done: false },
];

const STORAGE_KEY = "lycium_digital_declutter_v1";

export function DigitalDeclutterUtility() {
  const [listQuery, setListQuery] = useState("");
  const [tasks, setTasks] = useState<DeclutterTask[]>(DEFAULT_TASKS);
  const [area, setArea] = useState("");
  const [task, setTask] = useState("");
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "done">("all");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<DeclutterTask | null>(null);
  const [removed, setRemoved] = useState<RemovedRow<DeclutterTask>[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setTasks(parsed);
      }
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks, hydrated]);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task.trim()) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), area: area.trim() || "General", task: task.trim(), done: false }]);
    setArea("");
    setTask("");
  };

  const completed = tasks.filter((t) => t.done).length;
  const pct = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;
  const areas = Array.from(new Set(tasks.map(item => item.area)));
  const activeArea = areaFilter && areas.includes(areaFilter) ? areaFilter : null;
  const visibleTasks = tasks.filter(item => (!activeArea || item.area === activeArea)
    && (statusFilter === "all" || item.done === (statusFilter === "done"))
    && matchesUtilitySearch(listQuery, item.task, item.area));
  const visibleCompleted = visibleTasks.filter(item => item.done);
  const removeTasks = (targets: DeclutterTask[]) => {
    const ids = new Set(targets.map(item => item.id));
    setRemoved(current => [...current, ...targets.map(item => captureRemoval(tasks, item))]);
    if (editing && ids.has(editing.id)) setEditing(null);
    setTasks(current => current.filter(item => !ids.has(item.id)));
  };

  return (
    <div className="utility-chemistry digital-declutter" inert={!hydrated}>
      <section className="declutter-summary"><div><strong>Declutter progress</strong><span>{completed} of {tasks.length} tasks · {pct}%</span></div><div className="declutter-progress" role="progressbar" aria-label="Declutter progress" aria-valuemin={0} aria-valuemax={tasks.length || 1} aria-valuenow={completed}><span style={{ width: `${pct}%` }} /></div><button type="button" className="utility-chip" onClick={() => removeTasks(visibleCompleted)} disabled={!visibleCompleted.length}>{activeArea || listQuery.trim() || statusFilter !== "all" ? "Remove visible completed" : "Remove completed"}</button>{removed.length > 0 && <button type="button" className="utility-chip" onClick={() => { setTasks(current => restoreRemovals(current, removed)); setRemoved([]); }}><RotateCcw size={14}/> Undo removal</button>}</section>

      <form onSubmit={addTask} className="declutter-add-form">
        <input
          disabled={!hydrated}
          type="text"
          aria-label="Digital area"
          placeholder="Area (e.g. Google Drive)"
          value={area}
          onChange={(e) => setArea(e.target.value)}
        />
        <input
          disabled={!hydrated}
          type="text"
          aria-label="Declutter task"
          placeholder="Declutter action..."
          value={task}
          onChange={(e) => setTask(e.target.value)}
        />
        <button type="submit" className="utility-primary-button" disabled={!task.trim()}>
          Add
        </button>
      </form>

      <section className="declutter-list">
        <div className="utility-chip-row" role="group" aria-label="Filter tasks by area"><button type="button" className="utility-chip" aria-pressed={!activeArea} onClick={() => setAreaFilter(null)}>All areas</button>{areas.map((value) => <button key={value} type="button" className="utility-chip" aria-pressed={activeArea === value} onClick={() => setAreaFilter(value)}>{value}</button>)}</div>
        <div className="utility-chip-row" role="group" aria-label="Filter tasks by completion">
          {(["all", "pending", "done"] as const).map(value => <button key={value} type="button" className="utility-chip" aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)}>{value === "all" ? "All statuses" : value === "pending" ? "To do" : "Completed"}</button>)}
        </div>
        <button type="button" className="utility-chip" disabled={!visibleTasks.length} onClick={() => downloadChecklistCsv("lycium-declutter-matching.csv", checklistCsv([["Area", "Task", "Status"], ...visibleTasks.map(item => [item.area, item.task, item.done ? "Completed" : "To do"])]))}>Export matching tasks</button>
        <UtilityListSearch value={listQuery} onChange={setListQuery} count={visibleTasks.length} label="Declutter tasks search"/>
        {!visibleTasks.length && <p>No tasks match these filters.</p>}
          {visibleTasks.map((t) => (
          <article key={t.id} className={`declutter-task${t.done ? " is-done" : ""}`}>
            <label>
              <input
                type="checkbox"
                disabled={!hydrated}
                checked={t.done}
                onChange={() => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              />
              <span className="declutter-area">{t.area}</span><span className="declutter-task-text">{t.task}</span>
            </label>
            <button type="button" className="declutter-remove" aria-label={`Edit ${t.task}`} onClick={() => setEditing({ ...t })}><Pencil size={14}/></button>
            <button
              type="button"
              aria-label={`Remove ${t.task}`}
              onClick={() => removeTasks([t])}
              className="declutter-remove"
            >
              <Trash2 size={14} />
            </button>
            {editing?.id === t.id && <form className="planner-inline-edit" onSubmit={event => {
              event.preventDefault();
              if (!editing.task.trim()) return;
              setTasks(current => current.map(item => item.id === editing.id ? { ...item, area: editing.area.trim() || "General", task: editing.task.trim() } : item)); setEditing(null);
            }}><label>Task name<input required value={editing.task} onChange={event => setEditing({ ...editing, task: event.target.value })}/></label><label>Area<input value={editing.area} onChange={event => setEditing({ ...editing, area: event.target.value })}/></label><button type="submit">Save task</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></form>}
          </article>
        ))}
      </section>
    </div>
  );
}
