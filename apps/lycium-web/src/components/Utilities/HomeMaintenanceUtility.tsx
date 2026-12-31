"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import React, { useEffect, useState } from "react";
import { captureRemoval, restoreRemovals, type RemovedRow } from "./localListUndo";
import { Download, Pencil, Trash2, Wrench } from "lucide-react";
import "./studentUtilities.css";
import "./homeMaintenanceRefinements.css";
import "./plannerEditing.css";

interface MaintenanceTask {
  id: string;
  name: string;
  intervalDays: number;
  lastDone: string;
}

const STORAGE_KEY = "lycium_home_maintenance_v1";

function todayIso(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function HomeMaintenanceUtility() {
  const [listQuery, setListQuery] = useState("");
  const [dueFilter, setDueFilter] = useState<"All" | "Due now" | "Upcoming">("All");
  const [tasks, setTasks] = useState<MaintenanceTask[]>([
    { id: "1", name: "Replace HVAC / Air Filter", intervalDays: 90, lastDone: todayIso() },
    { id: "2", name: "Test Smoke & CO Detectors", intervalDays: 180, lastDone: todayIso() },
  ]);
  const [name, setName] = useState("");
  const [intervalDays, setIntervalDays] = useState("90");
  const [lastDone, setLastDone] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [removed, setRemoved] = useState<RemovedRow<MaintenanceTask>[]>([]);
  const [lastCompletion, setLastCompletion] = useState<{id: string; previous: string; date: string} | null>(null);
  const [editing, setEditing] = useState<MaintenanceTask | null>(null);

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
    const days = Number(intervalDays);
    if (!name.trim() || !Number.isSafeInteger(days) || days < 1 || days > 1825 || (lastDone && lastDone > todayIso())) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), name: name.trim(), intervalDays: days, lastDone: lastDone || todayIso() }]);
    setName("");
    setLastDone("");
  };

  const markDoneToday = (task: MaintenanceTask) => {
    const date = todayIso();
    if (task.lastDone === date) return;
    setLastCompletion({ id: task.id, previous: task.lastDone, date });
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, lastDone: date } : t));
    if (editing?.id === task.id) setEditing(null);
  };

  const today = todayIso();
  const visibleTasks = tasks.filter(task => {
    const due = addDays(task.lastDone, task.intervalDays);
    return (dueFilter === "All" || (dueFilter === "Due now" ? due <= today : due > today)) && matchesUtilitySearch(listQuery, task.name);
  }).sort((a,b) => addDays(a.lastDone, a.intervalDays).localeCompare(addDays(b.lastDone, b.intervalDays)));
  const exportSchedule = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Maintenance task", "Interval days", "Last completed", "Next due", "Status"], ...tasks.map((task) => {
      const due = addDays(task.lastDone, task.intervalDays);
      return [task.name, String(task.intervalDays), task.lastDone, due, due < today ? "Overdue" : due === today ? "Due today" : "Upcoming"];
    })];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lycium-maintenance-schedule.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry home-maintenance" inert={!hydrated}>
        <form onSubmit={addTask} className="home-maintenance-form">
          <input
            disabled={!hydrated}
            type="text"
            aria-label="Maintenance task name"
            placeholder="Maintenance task (e.g. Clean dryer vent)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            type="number"
            aria-label="Repeat interval in days"
            min={1}
            max={1825}
            step={1}
            required
            value={intervalDays}
            onChange={(e) => setIntervalDays(e.target.value)}
            placeholder="Days"
          />
          <label className="utility-chem-field"><span>Last completed (optional, defaults to today)</span><input type="date" value={lastDone} max={hydrated ? today : undefined} onChange={event => setLastDone(event.target.value)}/></label>
          <button
            type="submit"
            className="utility-primary-button"
          >
            Add Task
          </button>
        </form>

        <section className="maintenance-ledger">
          <header><div><h3><Wrench size={15} /> Maintenance schedule</h3><span>{tasks.length} recurring task{tasks.length === 1 ? "" : "s"}</span></div><button type="button" className="utility-chip" onClick={exportSchedule} disabled={!tasks.length}><Download size={14} /> Export CSV</button></header>
          {(removed.length > 0 || lastCompletion) && <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
            {removed.length > 0 && <button type="button" className="utility-chip" onClick={() => { setTasks(current => restoreRemovals(current, removed)); setRemoved([]); }}>Undo removed tasks ({removed.length})</button>}
            {lastCompletion && <button type="button" className="utility-chip" onClick={() => { setTasks(current => current.map(task => task.id === lastCompletion.id && task.lastDone === lastCompletion.date ? { ...task, lastDone: lastCompletion.previous } : task)); if (editing?.id === lastCompletion.id) setEditing(null); setLastCompletion(null); }}>Undo last completion</button>}
          </div>}
          <div className="utility-chip-row" role="group" aria-label="Filter maintenance by due date">{(["All", "Due now", "Upcoming"] as const).map(value => <button type="button" className="utility-chip" key={value} aria-pressed={dueFilter === value} onClick={() => setDueFilter(value)}>{value}</button>)}</div>
          <UtilityListSearch value={listQuery} onChange={setListQuery} count={visibleTasks.length} label="Maintenance tasks search"/>
          {!visibleTasks.length && <p role="status">No matching maintenance tasks.</p>}
          {visibleTasks.map((t) => {
            const nextDue = addDays(t.lastDone, t.intervalDays);
            const overdue = nextDue < today;
            return (
              <article key={t.id} className="maintenance-row">
                <div className="maintenance-task-info">
                  <strong>{t.name}</strong>
                  <div>
                    Every {t.intervalDays} days · Last: {t.lastDone} ·{" "}
                    <span className={overdue ? "is-overdue" : nextDue === today ? "is-due" : ""}>Next due: {nextDue}</span>
                  </div>
                </div>
                <div className="maintenance-actions">
                  <button
                    type="button"
                    disabled={t.lastDone === today}
                    onClick={() => markDoneToday(t)}
                    className="utility-chip"
                  >
                    Mark Done Today
                  </button>
                  <button disabled={!hydrated} type="button" className="maintenance-remove" aria-label={`Edit ${t.name}`} onClick={() => setEditing({ ...t })}><Pencil size={14}/></button>
                  <button
                    type="button"
                    onClick={() => { setRemoved(current => [...current, captureRemoval(tasks, t)]); setTasks(prev => prev.filter(item => item.id !== t.id)); if (editing?.id === t.id) setEditing(null); if (lastCompletion?.id === t.id) setLastCompletion(null); }}
                    className="maintenance-remove"
                    aria-label={`Remove ${t.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {editing?.id === t.id && <form className="planner-inline-edit" onSubmit={event => {
                  event.preventDefault();
                  if (!editing.name.trim() || !Number.isInteger(editing.intervalDays) || editing.intervalDays < 1 || editing.intervalDays > 1825 || !/^\d{4}-\d{2}-\d{2}$/.test(editing.lastDone) || editing.lastDone > today) return;
                  setTasks(current => current.map(item => item.id === editing.id ? { ...editing, name: editing.name.trim() } : item)); if (lastCompletion?.id === editing.id) setLastCompletion(null); setEditing(null);
                }}><label>Task name<input required maxLength={150} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
                  <label>Interval days<input required type="number" min={1} max={1825} step={1} value={editing.intervalDays} onChange={event => setEditing({ ...editing, intervalDays: Number(event.target.value) })}/></label>
                  <label>Last completed<input required type="date" max={today} value={editing.lastDone} onChange={event => setEditing({ ...editing, lastDone: event.target.value })}/></label>
                  <button type="submit">Save schedule</button><button type="button" onClick={() => setEditing(null)}>Cancel</button>
                </form>}
              </article>
            );
          })}
        </section>
      </div>
  );
}
