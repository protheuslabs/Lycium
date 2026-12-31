"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import "./lifeDashboardRefinements.css";

const STORAGE_KEY = "lycium_life_dashboard_v1";
const DEFAULT_FOCUS = "Finish weekly priorities";
const DEFAULT_PRIORITIES = ["", "", ""];
type DashboardState = { focus: string; priorities: string[]; energy: number; completed: boolean[]; date: string };

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function LifeDashboardUtility() {
  const [focus, setFocus] = useState(DEFAULT_FOCUS);
  const [priorities, setPriorities] = useState(DEFAULT_PRIORITIES);
  const [energy, setEnergy] = useState(4);
  const [completed, setCompleted] = useState([false, false, false]);
  const [resetSnapshot, setResetSnapshot] = useState<boolean[] | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [date, setDate] = useState(todayKey);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<DashboardState>;
        const isToday = !parsed.date || parsed.date === todayKey();
        if (isToday && typeof parsed.focus === "string") setFocus(parsed.focus);
        if (isToday && Array.isArray(parsed.priorities) && parsed.priorities.length === 3 && parsed.priorities.every((item) => typeof item === "string")) setPriorities(parsed.priorities);
        if (isToday && typeof parsed.energy === "number" && parsed.energy >= 1 && parsed.energy <= 5) setEnergy(parsed.energy);
        if (isToday && Array.isArray(parsed.completed) && parsed.completed.length === 3) setCompleted(parsed.completed.map(Boolean));
      }
    } catch { /* Optional local state */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ focus, priorities, energy, completed, date } satisfies DashboardState)); } catch { /* Optional local state */ }
  }, [focus, priorities, energy, completed, hydrated, date]);

  useEffect(() => {
    const refresh = () => {
      const next = todayKey();
      if (next === date) return;
      setDate(next); setFocus(DEFAULT_FOCUS); setPriorities(DEFAULT_PRIORITIES);
      setEnergy(4); setCompleted([false, false, false]); setResetSnapshot(null);
    };
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [date]);

  const completedCount = completed.filter((done, index) => done && priorities[index]?.trim()).length;

  return (
    <div className="life-dashboard" inert={!hydrated}>
      <section className="life-dashboard-top">
        <label className="life-dashboard-focus"><span>Today&apos;s main focus</span><input type="text" value={focus} onChange={(event) => setFocus(event.target.value)} /></label>
        <label className="life-dashboard-energy"><span>Energy check-in <strong>{energy}/5</strong></span><input aria-label={`Energy level ${energy} out of 5`} type="range" min={1} max={5} value={energy} onChange={(event) => setEnergy(Number(event.target.value))} /><span className="life-dashboard-energy-scale"><span>Low</span><span>High</span></span></label>
      </section>

      <section className="life-dashboard-priorities">
        <header><div><h3>Top 3 priorities</h3><p>Mark each one as you finish it.</p></div><strong>{completedCount}/3 complete</strong></header>
        <button type="button" className="utility-chip" disabled={!completedCount} onClick={() => { setResetSnapshot(completed); setCompleted([false, false, false]); }}>Reset completion checks</button>{resetSnapshot && <button type="button" className="utility-chip" onClick={() => { setCompleted(resetSnapshot); setResetSnapshot(null); }}>Undo reset</button>}
        <div className="life-dashboard-priority-list">
          {priorities.map((value, index) => (
            <div className={`life-dashboard-priority${completed[index] && value.trim() ? " is-complete" : ""}`} key={index}>
              <input aria-label={`Complete priority ${index + 1}`} type="checkbox" disabled={!value.trim()} checked={Boolean(value.trim() && completed[index])} onChange={(event) => { const checked = event.target.checked; setResetSnapshot(null); setCompleted((items) => items.map((item, itemIndex) => itemIndex === index ? checked : item)); }} />
              <input aria-label={`Priority ${index + 1}`} type="text" placeholder={`Priority ${index + 1}`} value={value} onChange={(event) => { const next = event.target.value; setResetSnapshot(null); setPriorities((items) => items.map((item, itemIndex) => itemIndex === index ? next : item)); if (next !== value) setCompleted(items => items.map((item, i) => i === index ? false : item)); }} />
            </div>
          ))}
        </div>
        <div className="life-dashboard-progress" role="progressbar" aria-label="Daily priorities completed" aria-valuemin={0} aria-valuemax={3} aria-valuenow={completedCount}><i style={{ width: `${(completedCount / 3) * 100}%` }} /></div>
      </section>

      <nav className="life-dashboard-links" aria-label="Quick links">
        <Link href="/tools/planner">Planner Studio <span aria-hidden="true">→</span></Link>
        <Link href="/utilities/pomodoro-timer">Pomodoro Timer <span aria-hidden="true">→</span></Link>
        <Link href="/utilities/weekly-budget">Weekly Budget <span aria-hidden="true">→</span></Link>
        <Link href="/utilities/habit-tracker">Habit Tracker <span aria-hidden="true">→</span></Link>
      </nav>
    </div>
  );
}
