"use client";

import React, { useEffect, useState } from "react";

interface ScreenLog {
  id: string;
  date: string;
  app: string;
  category: "Social" | "Entertainment" | "Study/Work" | "Other";
  minutes: number;
}

const STORAGE_KEY = "lycium_screen_time_journal_v1";

export function ScreenTimeJournalUtility() {
  const [logs, setLogs] = useState<ScreenLog[]>([]);
  const [app, setApp] = useState("");
  const [category, setCategory] = useState<ScreenLog["category"]>("Social");
  const [minutes, setMinutes] = useState("30");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setLogs(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs]);

  const addLog = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, parseInt(minutes, 10) || 0);
    if (!app.trim() || mins <= 0) return;
    setLogs((prev) => [
      { id: crypto.randomUUID(), date: new Date().toISOString().slice(0, 10), app: app.trim(), category, minutes: mins },
      ...prev,
    ]);
    setApp("");
  };

  const totalMin = logs.reduce((s, l) => s + l.minutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <span className="text-sm text-slate-600 dark:text-slate-400">Total Logged Screen Time</span>
        <span className="text-lg font-bold text-slate-900 dark:text-white">
          {Math.floor(totalMin / 60)}h {totalMin % 60}m
        </span>
      </div>

      <form onSubmit={addLog} className="flex flex-wrap gap-2">
        <input
          type="text"
          placeholder="App or site (e.g. YouTube)"
          value={app}
          onChange={(e) => setApp(e.target.value)}
          className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ScreenLog["category"])}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="Social">Social</option>
          <option value="Entertainment">Entertainment</option>
          <option value="Study/Work">Study/Work</option>
          <option value="Other">Other</option>
        </select>
        <input
          type="number"
          min={1}
          max={1440}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          placeholder="Min"
        />
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Log
        </button>
      </form>

      <div className="space-y-2">
        {logs.length === 0 && (
          <p className="text-sm text-slate-500">No screen time entries logged yet.</p>
        )}
        {logs.map((l) => (
          <div
            key={l.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <span className="font-medium text-slate-900 dark:text-white">{l.app}</span>
              <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {l.category}
              </span>
              <span className="ml-2 text-xs text-slate-400">{l.date}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-semibold">{l.minutes}m</span>
              <button
                type="button"
                onClick={() => setLogs((prev) => prev.filter((x) => x.id !== l.id))}
                className="text-xs text-slate-400 hover:text-rose-500"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
