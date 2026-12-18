"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import React, { useEffect, useState } from "react";

type Algo = "bubble" | "selection" | "insertion";

function randomArray(len: number): number[] {
  return Array.from({ length: len }, () => Math.floor(Math.random() * 85) + 15);
}

export function AlgorithmVisualizerUtility() {
  const [algo, setAlgo] = useState<Algo>("bubble");
  const [arr, setArr] = useState<number[]>([62, 28, 85, 41, 73, 19, 56, 92, 34, 67, 23, 79, 48, 16, 88, 51, 37, 70, 25, 60]);
  const [active, setActive] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const [comparisons, setComparisons] = useState(0);

  const reset = () => {
    setRunning(false);
    setActive([]);
    setComparisons(0);
    setArr(randomArray(20));
  };

  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const run = async () => {
      const a = [...arr];
      let comps = 0;

      if (algo === "bubble") {
        for (let i = 0; i < a.length && !cancelled; i++) {
          for (let j = 0; j < a.length - i - 1 && !cancelled; j++) {
            setActive([j, j + 1]);
            comps++;
            setComparisons(comps);
            if (a[j] > a[j + 1]) {
              [a[j], a[j + 1]] = [a[j + 1], a[j]];
              setArr([...a]);
            }
            await sleep(35);
          }
        }
      } else if (algo === "selection") {
        for (let i = 0; i < a.length && !cancelled; i++) {
          let min = i;
          for (let j = i + 1; j < a.length && !cancelled; j++) {
            setActive([min, j]);
            comps++;
            setComparisons(comps);
            if (a[j] < a[min]) min = j;
            await sleep(35);
          }
          if (min !== i) {
            [a[i], a[min]] = [a[min], a[i]];
            setArr([...a]);
          }
        }
      } else {
        for (let i = 1; i < a.length && !cancelled; i++) {
          const key = a[i];
          let j = i - 1;
          while (j >= 0 && a[j] > key && !cancelled) {
            setActive([j, j + 1]);
            comps++;
            setComparisons(comps);
            a[j + 1] = a[j];
            j--;
            setArr([...a]);
            await sleep(35);
          }
          a[j + 1] = key;
          setArr([...a]);
        }
      }

      if (!cancelled) {
        setActive([]);
        setRunning(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [running, algo]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy current array" text={JSON.stringify({ algorithm: algo, values: arr })}/></div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <select
            value={algo}
            disabled={running}
            onChange={(e) => setAlgo(e.target.value as Algo)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="bubble">Bubble Sort</option>
            <option value="selection">Selection Sort</option>
            <option value="insertion">Insertion Sort</option>
          </select>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {running ? "Pause" : "Sort"}
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"
          >
            Shuffle
          </button>
        </div>
        <span className="text-xs text-slate-500">Comparisons: {comparisons}</span>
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
