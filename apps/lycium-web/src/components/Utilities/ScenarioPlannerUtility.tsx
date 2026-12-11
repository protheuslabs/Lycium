"use client";

import React, { useState } from "react";

interface Scenario {
  name: string;
  probability: number;
  outcome: number;
  notes: string;
}

export function ScenarioPlannerUtility() {
  const [scenarios, setScenarios] = useState<Scenario[]>([
    { name: "Best Case", probability: 25, outcome: 120000, notes: "Strong adoption & low churn" },
    { name: "Base Case", probability: 55, outcome: 75000, notes: "Steady organic growth" },
    { name: "Worst Case", probability: 20, outcome: 30000, notes: "Slow market uptake" },
  ]);

  const totalProb = scenarios.reduce((s, x) => s + x.probability, 0);
  const expectedValue =
    totalProb > 0 ? scenarios.reduce((s, x) => s + (x.probability / totalProb) * x.outcome, 0) : 0;

  const update = (idx: number, patch: Partial<Scenario>) => {
    setScenarios((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="text-xs text-slate-500">Probability-Weighted Expected Value</div>
          <div className="text-2xl font-bold">{Math.round(expectedValue).toLocaleString()}</div>
        </div>
        <span className={`text-xs font-medium ${totalProb === 100 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
          Total Probability: {totalProb}% {totalProb !== 100 ? "(normalized automatically)" : ""}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {scenarios.map((s, idx) => (
          <div key={idx} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <input
              type="text"
              value={s.name}
              onChange={(e) => update(idx, { name: e.target.value })}
              className="w-full rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label>
                <span className="text-slate-500">Prob (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={s.probability}
                  onChange={(e) => update(idx, { probability: Number(e.target.value) || 0 })}
                  className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label>
                <span className="text-slate-500">Outcome</span>
                <input
                  type="number"
                  value={s.outcome}
                  onChange={(e) => update(idx, { outcome: Number(e.target.value) || 0 })}
                  className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
            <textarea
              rows={2}
              value={s.notes}
              onChange={(e) => update(idx, { notes: e.target.value })}
              placeholder="Assumptions..."
              className="w-full rounded border border-slate-300 bg-slate-50 p-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
