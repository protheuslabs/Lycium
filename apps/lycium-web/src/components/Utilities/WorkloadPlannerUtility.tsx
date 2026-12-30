"use client";

import React, { useEffect, useState } from "react";
import "./workloadPlannerRefinements.css";

interface Commitment {
  id: string;
  title: string;
  day: string;
  hours: number;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STORAGE_KEY = "lycium_workload_planner_v1";

export function WorkloadPlannerUtility() {
  const [dailyCapacity, setDailyCapacity] = useState(8);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [items, setItems] = useState<Commitment[]>([
    { id: "1", title: "Classes & Labs", day: "Mon", hours: 5 },
    { id: "2", title: "Part-time Shift", day: "Mon", hours: 4 },
    { id: "3", title: "Problem Set", day: "Wed", hours: 3.5 },
  ]);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("Mon");
  const [hours, setHours] = useState("2");
  const [hydrated, setHydrated] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.dailyCapacity === "number") setDailyCapacity(parsed.dailyCapacity);
        if (parsed.overrides && typeof parsed.overrides === "object") setOverrides(Object.fromEntries(Object.entries(parsed.overrides).filter(([day, value]) => DAYS.includes(day) && typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 24)) as Record<string, number>);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ dailyCapacity, items, overrides }));
    } catch {
      // ignore storage errors
    }
  }, [dailyCapacity, items, overrides, hydrated]);

  const addCommitment = (e: React.FormEvent) => {
    e.preventDefault();
    const h = parseFloat(hours);
    if (!title.trim() || !Number.isFinite(h) || h < 0.25 || h > 24) return;
    setItems((prev) => [...prev, { id: crypto.randomUUID(), title: title.trim(), day, hours: h }]);
    setTitle("");
  };

  const removeCommitment = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (editId === id) setEditId(null);
  };

  const updateCommitmentHours = (id: string, value: string) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0.25 || parsed > 24) return;
    setItems((prev) => prev.map((item) => item.id === id ? { ...item, hours: parsed } : item));
  };

  const totalsByDay = DAYS.map((d) => {
    const dayItems = items.filter((i) => i.day === d);
    const total = dayItems.reduce((sum, i) => sum + i.hours, 0);
    const capacity = overrides[d] ?? dailyCapacity;
    return { day: d, total, capacity, items: dayItems, overloaded: total > capacity };
  });

  const weeklyTotal = totalsByDay.reduce((s, d) => s + d.total, 0);
  const overloadedDays = totalsByDay.filter((d) => d.overloaded).length;

  return (
    <div className="workload-planner">
        <div className="workload-summary">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Daily Capacity (hrs):
            </label>
            <input
              aria-label="Default daily capacity"
              type="number"
              min={1}
              max={24}
              step={0.5}
              value={dailyCapacity}
              onChange={(e) => setDailyCapacity(Math.min(24, Math.max(1, parseFloat(e.target.value) || 8)))}
              className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex gap-4 text-sm">
            <span className="text-slate-600 dark:text-slate-400">
              Weekly Total: <strong className="text-slate-900 dark:text-white">{weeklyTotal.toFixed(1)}h</strong>
            </span>
            <span className={overloadedDays > 0 ? "font-medium text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}>
              {overloadedDays > 0 ? `${overloadedDays} overloaded day(s)` : "Balanced week"}
            </span>
          </div>
        </div>

        <form onSubmit={addCommitment} className="workload-form">
          <input
            type="text"
            placeholder="Commitment or task..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <select
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <input
            type="number"
            min={0.25}
            max={24}
            step={0.25}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            placeholder="Hours"
          />
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            disabled={!title.trim() || Number(hours) < 0.25 || Number(hours) > 24}
          >
            Add
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {totalsByDay.map((d) => {
            const pct = d.capacity === 0 ? (d.total > 0 ? 100 : 0) : Math.min(100, Math.round((d.total / d.capacity) * 100));
            return (
              <div key={d.day} className={`workload-day${d.overloaded ? " is-overloaded" : ""}`}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">{d.day}</span>
                  <span className={`text-xs font-medium ${d.overloaded ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`}>
                    {d.total.toFixed(1)} / {d.capacity}h
                  </span>
                </div>
                <label className="workload-hours"><span>Capacity (hrs)</span><input type="number" min={0} max={24} step={0.5} aria-label={`${d.day} capacity`} value={overrides[d.day] ?? ""} placeholder={String(dailyCapacity)} onChange={(event) => {
                  const value = event.target.value; const capacity = Number(value);
                  if (value === "") setOverrides((previous) => { const next = { ...previous }; delete next[d.day]; return next; });
                  else if (Number.isFinite(capacity) && capacity >= 0 && capacity <= 24) setOverrides((previous) => ({ ...previous, [d.day]: capacity }));
                }} /></label>
                <div className="workload-day-bar" role="progressbar" aria-label={`${d.day} workload`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${d.total} of ${d.capacity} hours`}>
                  <div
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <ul className="space-y-1.5">
                  {d.items.length === 0 && (
                    <li className="text-xs text-slate-400">No commitments</li>
                  )}
                  {d.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
                      {editId === item.id ? <form className="min-w-0 flex flex-wrap gap-1" onSubmit={event => { event.preventDefault(); if (!editTitle.trim()) return; setItems(previous => previous.map(entry => entry.id === item.id ? { ...entry, title: editTitle.trim() } : entry)); setEditId(null); }}><input className="min-w-0 w-full" aria-label="Edit commitment name" value={editTitle} onChange={event => setEditTitle(event.target.value)} autoFocus/><button type="submit" disabled={!editTitle.trim()}>Save</button><button type="button" onClick={() => setEditId(null)}>Cancel</button></form> : <div className="flex min-w-0 w-full items-center gap-1"><span className="min-w-0 flex-1 break-words">{item.title}</span><button type="button" className="shrink-0" aria-label={`Rename ${item.title}`} onClick={() => { setEditId(item.id); setEditTitle(item.title); }}>Edit</button></div>}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select aria-label={`Day for ${item.title}`} value={item.day} onChange={(event) => { const day = event.target.value; setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, day } : entry)); }}>{DAYS.map((day) => <option key={day}>{day}</option>)}</select>
                        <label className="workload-hours"><input aria-label={`Hours for ${item.title}`} type="number" min={0.25} max={24} step={0.25} value={item.hours} onChange={(event) => updateCommitmentHours(item.id, event.target.value)} /></label>
                        <button
                          type="button"
                          onClick={() => removeCommitment(item.id)}
                          className="text-slate-400 hover:text-rose-500"
                          aria-label={`Remove ${item.title}`}
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
  );
}
