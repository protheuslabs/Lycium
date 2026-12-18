"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import React, { useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./digitalDeclutterRefinements.css";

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
  const [areaFilter, setAreaFilter] = useState("All");
  const [hydrated, setHydrated] = useState(false);
  const [removed, setRemoved] = useState<DeclutterTask[]>([]);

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
  const areas = ["All", ...Array.from(new Set(tasks.map((item) => item.area)))];
  const visibleTasks = areaFilter === "All" ? tasks : tasks.filter((item) => item.area === areaFilter);

  return (
    <div className="utility-chemistry digital-declutter" inert={!hydrated}>
      <div className="utility-row-actions"><UtilityCopyButton label="Copy remaining tasks" text={tasks.filter(t => !t.done).map(t => `${t.area}: ${t.task}`).join("\n")}/></div>
      <section className="declutter-summary"><div><strong>Declutter progress</strong><span>{completed} of {tasks.length} tasks · {pct}%</span></div><div className="declutter-progress" role="progressbar" aria-label="Declutter progress" aria-valuemin={0} aria-valuemax={tasks.length || 1} aria-valuenow={completed}><span style={{ width: `${pct}%` }} /></div><button type="button" className="utility-chip" onClick={() => { setRemoved(tasks.filter(item => item.done)); setTasks(current => current.filter(item => !item.done)); }} disabled={!completed}>Remove completed</button>{removed.length > 0 && <button type="button" className="utility-chip" onClick={() => { setTasks(current => [...current, ...removed.filter(item => !current.some(existing => existing.id === item.id))]); setRemoved([]); }}><RotateCcw size={14}/> Undo removal</button>}</section>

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
        <div className="utility-chip-row" role="group" aria-label="Filter tasks by area">{areas.map((value) => <button key={value} type="button" className="utility-chip" aria-pressed={areaFilter === value} onClick={() => setAreaFilter(value)}>{value}</button>)}</div>
        <UtilityListSearch value={listQuery} onChange={setListQuery} count={visibleTasks.filter(item => matchesUtilitySearch(listQuery, item.task, item.area)).length} label="Declutter tasks search"/>
          {visibleTasks.filter(item => matchesUtilitySearch(listQuery, item.task, item.area)).map((t) => (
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
            <button
              type="button"
              aria-label={`Remove ${t.task}`}
              onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
              className="declutter-remove"
            >
              <Trash2 size={14} />
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
