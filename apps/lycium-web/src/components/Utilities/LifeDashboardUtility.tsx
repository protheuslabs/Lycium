"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "lycium_life_dashboard_v1";

export function LifeDashboardUtility() {
  const [focus, setFocus] = useState("Finish weekly priorities");
  const [priorities, setPriorities] = useState(["", "", ""]);
  const [energy, setEnergy] = useState(4);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p.focus === "string") setFocus(p.focus);
        if (Array.isArray(p.priorities) && p.priorities.length === 3) setPriorities(p.priorities);
        if (typeof p.energy === "number") setEnergy(p.energy);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ focus, priorities, energy }));
    } catch {
      // ignore
    }
  }, [focus, priorities, energy]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Today&apos;s Main Focus
          </label>
          <input
            type="text"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Energy / Mood Check-in ({energy}/5)
          </label>
          <input
            type="range"
            min={1}
            max={5}
            value={energy}
            onChange={(e) => setEnergy(parseInt(e.target.value, 10))}
            className="mt-2 w-full"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Top 3 Priorities</h3>
        <div className="space-y-2">
          {priorities.map((val, idx) => (
            <input
              key={idx}
              type="text"
              placeholder={`Priority #${idx + 1}...`}
              value={val}
              onChange={(e) => {
                const next = [...priorities];
                next[idx] = e.target.value;
                setPriorities(next);
              }}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/tools/planner" className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900">
          Planner Studio →
        </Link>
        <Link href="/utilities/pomodoro-timer" className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900">
          Pomodoro Timer →
        </Link>
        <Link href="/utilities/weekly-budget" className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900">
          Weekly Budget →
        </Link>
        <Link href="/utilities/habit-tracker" className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900">
          Habit Tracker →
        </Link>
      </div>
    </div>
  );
}
