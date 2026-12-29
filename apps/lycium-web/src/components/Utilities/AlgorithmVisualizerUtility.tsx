"use client";

import React, { useEffect, useMemo, useState } from "react";

import { sortingSteps, type SortingAlgorithm as Algo } from "./algorithmVisualizerModel";

// A stable initial example prevents random server/client hydration mismatch. Shuffle stays random.
const INITIAL_VALUES = [42, 77, 24, 65, 39, 92, 18, 56, 30, 84, 50, 21, 71, 45, 97, 33, 60, 26, 88, 15];

function randomArray(len: number): number[] {
  return Array.from({ length: len }, () => Math.floor(Math.random() * 85) + 15);
}

export function AlgorithmVisualizerUtility() {
  const [algo, setAlgo] = useState<Algo>("bubble");
  const [initial, setInitial] = useState<number[]>(() => [...INITIAL_VALUES]);
  const [cursor, setCursor] = useState(0);
  const [running, setRunning] = useState(false);
  const steps = useMemo(() => sortingSteps(initial, algo), [initial, algo]);
  const { values: arr, active, comparisons } = steps[cursor] ?? steps[0]!;
  const finished = cursor === steps.length - 1;
  const reset = () => { setRunning(false); setCursor(0); setInitial(randomArray(20)); };

  useEffect(() => {
    if (!running) return;
    if (finished) { setRunning(false); return; }
    const timer = window.setTimeout(() => setCursor(index => Math.min(index + 1, steps.length - 1)), 35);
    return () => window.clearTimeout(timer);
  }, [running, cursor, finished, steps.length]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <select
            value={algo}
            disabled={running}
            onChange={(e) => { setAlgo(e.target.value as Algo); setCursor(0); }}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="bubble">Bubble Sort</option>
            <option value="selection">Selection Sort</option>
            <option value="insertion">Insertion Sort</option>
          </select>
          <button
            type="button"
            onClick={() => { if (finished) setCursor(0); setRunning(r => !r); }}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {running ? "Pause" : finished ? "Replay" : cursor ? "Resume" : "Sort"}
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"
          >
            Shuffle
          </button>
        </div>
        <span role="status" className="text-xs text-slate-500">Comparisons: {comparisons}</span>
      </div>

      <div className="flex h-64 items-end gap-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        {arr.map((val, idx) => (
          <div
            key={idx}
            className={`flex-1 rounded-t transition-all ${
              active.includes(idx) ? "bg-indigo-500" : "bg-slate-400 dark:bg-slate-600"
            }`}
            style={{ height: `${val}%` }}
            title={`${val}`}
          />
        ))}
      </div>
    </div>
  );
}
