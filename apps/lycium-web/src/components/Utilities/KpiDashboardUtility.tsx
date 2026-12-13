"use client";

import React, { useEffect, useState } from "react";

interface Kpi {
  id: string;
  name: string;
  current: number;
  target: number;
  unit: string;
}

const STORAGE_KEY = "lycium_kpi_dashboard_v1";

export function KpiDashboardUtility() {
  const [kpis, setKpis] = useState<Kpi[]>([
    { id: "1", name: "Weekly Study Hours", current: 14, target: 20, unit: "hrs" },
    { id: "2", name: "Practice Problems Solved", current: 42, target: 50, unit: "" },
  ]);
  const [name, setName] = useState("");
  const [current, setCurrent] = useState("0");
  const [target, setTarget] = useState("100");
  const [unit, setUnit] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setKpis(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(kpis));
    } catch {
      // ignore
    }
  }, [kpis]);

  const addKpi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setKpis((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: name.trim(),
        current: Number(current) || 0,
        target: Math.max(1, Number(target) || 100),
        unit: unit.trim(),
      },
    ]);
    setName("");
  };

  return (
    <div className="space-y-6">
      <form onSubmit={addKpi} className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="KPI name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="number"
          placeholder="Current"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="number"
          placeholder="Target"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <input
          type="text"
          placeholder="Unit (e.g. %, $)"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Add KPI
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        {kpis.map((k) => {
          const pct = Math.min(100, Math.round((k.current / k.target) * 100));
          return (
            <div key={k.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-sm">{k.name}</span>
                <button type="button" onClick={() => setKpis((prev) => prev.filter((x) => x.id !== k.id))} className="text-xs text-slate-400 hover:text-rose-500">
                  ×
                </button>
              </div>
              <div className="mb-2 flex items-baseline justify-between text-xs text-slate-500">
                <span>
                  <strong className="text-lg text-slate-900 dark:text-white">{k.current}</strong> / {k.target} {k.unit}
                </span>
                <span>{pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
