"use client";

import React, { useEffect, useState } from "react";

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
  const [tasks, setTasks] = useState<DeclutterTask[]>(DEFAULT_TASKS);
  const [area, setArea] = useState("");
  const [task, setTask] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) setTasks(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task.trim()) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), area: area.trim() || "General", task: task.trim(), done: false }]);
    setArea("");
    setTask("");
  };

  const completed = tasks.filter((t) => t.done).length;
  const pct = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">Declutter Progress</span>
          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
            {completed} / {tasks.length} ({pct}%)
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <form onSubmit={addTask} className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="Area (e.g. Google Drive)"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          className="w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="text"
          placeholder="Declutter action..."
          value={task}
          onChange={(e) => setTask(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add
        </button>
      </form>

      <div className="space-y-2">
        {tasks.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={t.done}
                onChange={() => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              />
              <div>
                <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {t.area}
                </span>
                <span className={t.done ? "line-through text-slate-400" : "text-slate-900 dark:text-white"}>{t.task}</span>
              </div>
            </label>
            <button
              type="button"
              onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-xs text-slate-400 hover:text-rose-500"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
