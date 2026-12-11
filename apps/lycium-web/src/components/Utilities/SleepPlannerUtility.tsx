"use client";

import React, { useMemo, useState } from "react";

function formatTime(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function SleepPlannerUtility() {
  const [mode, setMode] = useState<"wake" | "bed">("wake");
  const [timeStr, setTimeStr] = useState("07:00");
  const [fallAsleepMin, setFallAsleepMin] = useState(15);

  const cycles = useMemo(() => {
    const [hh, mm] = timeStr.split(":").map((n) => parseInt(n, 10) || 0);
    const baseMin = hh * 60 + mm;
    const cycleCounts = [6, 5, 4, 3]; // 9h, 7.5h, 6h, 4.5h

    return cycleCounts.map((count) => {
      const sleepMin = count * 90;
      const targetMin =
        mode === "wake"
          ? baseMin - sleepMin - fallAsleepMin
          : baseMin + sleepMin + fallAsleepMin;
      return {
        cycles: count,
        hours: (sleepMin / 60).toFixed(1),
        time: formatTime(targetMin),
        recommended: count === 5 || count === 6,
      };
    });
  }, [mode, timeStr, fallAsleepMin]);

  return (
    <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex rounded-lg border border-slate-200 p-1 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setMode("wake")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                mode === "wake"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              I want to wake up at
            </button>
            <button
              type="button"
              onClick={() => setMode("bed")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                mode === "bed"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              I am going to bed at
            </button>
          </div>

          <input
            type="time"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />

          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <label>Fall asleep buffer (min):</label>
            <input
              type="number"
              min={0}
              max={60}
              value={fallAsleepMin}
              onChange={(e) => setFallAsleepMin(Math.max(0, parseInt(e.target.value, 10) || 0))}
              className="w-16 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            {mode === "wake" ? "Recommended Bedtimes" : "Recommended Wake-up Times"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cycles.map((c) => (
              <div
                key={c.cycles}
                className={`rounded-xl border p-4 ${
                  c.recommended
                    ? "border-indigo-300 bg-indigo-50/50 dark:border-indigo-800 dark:bg-indigo-950/30"
                    : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                }`}
              >
                <div className="text-2xl font-bold text-slate-900 dark:text-white">{c.time}</div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {c.cycles} cycles · {c.hours} hours of sleep
                </div>
                {c.recommended && (
                  <span className="mt-2 inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                    Optimal
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
  );
}
