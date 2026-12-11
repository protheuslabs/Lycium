"use client";

import React, { useEffect, useState } from "react";

interface MaintenanceTask {
  id: string;
  name: string;
  intervalDays: number;
  lastDone: string;
}

const STORAGE_KEY = "lycium_home_maintenance_v1";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function HomeMaintenanceUtility() {
  const [tasks, setTasks] = useState<MaintenanceTask[]>([
    { id: "1", name: "Replace HVAC / Air Filter", intervalDays: 90, lastDone: todayIso() },
    { id: "2", name: "Test Smoke & CO Detectors", intervalDays: 180, lastDone: todayIso() },
  ]);
  const [name, setName] = useState("");
  const [intervalDays, setIntervalDays] = useState("90");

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
    const days = Math.max(1, parseInt(intervalDays, 10) || 30);
    if (!name.trim()) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), name: name.trim(), intervalDays: days, lastDone: todayIso() }]);
    setName("");
  };

  const markDoneToday = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, lastDone: todayIso() } : t)));
  };

  const today = todayIso();

  return (
    <div className="space-y-6">
        <form onSubmit={addTask} className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Maintenance task (e.g. Clean dryer vent)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="number"
            min={1}
            max={1825}
            value={intervalDays}
            onChange={(e) => setIntervalDays(e.target.value)}
            className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            placeholder="Days"
          />
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Add Task
          </button>
        </form>

        <div className="space-y-2">
          {tasks.map((t) => {
            const nextDue = addDays(t.lastDone, t.intervalDays);
            const overdue = nextDue < today;
            return (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">{t.name}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    Every {t.intervalDays} days · Last: {t.lastDone} ·{" "}
                    <span className={overdue ? "font-semibold text-rose-600 dark:text-rose-400" : ""}>
                      Next due: {nextDue}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => markDoneToday(t.id)}
                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    Mark Done Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setTasks((prev) => prev.filter((item) => item.id !== t.id))}
                    className="text-xs text-slate-400 hover:text-rose-500"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
  );
}
