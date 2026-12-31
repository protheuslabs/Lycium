"use client";

import { matchesUtilitySearch, UtilityListSearch } from "./UtilityListSearch";

import React, { useEffect, useState } from "react";
import { Download, Pencil, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./screenTimeJournalRefinements.css";
import "./plannerEditing.css";
import { usageByDay } from "./dec31LifeModel";

interface ScreenLog {
  id: string;
  date: string;
  app: string;
  category: "Social" | "Entertainment" | "Study/Work" | "Other";
  minutes: number;
}

const STORAGE_KEY = "lycium_screen_time_journal_v1";

function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function ScreenTimeJournalUtility() {
  const [listQuery, setListQuery] = useState("");
  const [logs, setLogs] = useState<ScreenLog[]>([]);
  const [app, setApp] = useState("");
  const [category, setCategory] = useState<ScreenLog["category"]>("Social");
  const [minutes, setMinutes] = useState("30");
  const [date, setDate] = useState('');
  const [range, setRange] = useState<"7" | "30" | "all">("7");
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState<ScreenLog | null>(null);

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
    // Read the browser-local calendar day only after hydration.
    setDate(localDate());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs, hydrated]);

  const addLog = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(minutes);
    if (!app.trim() || !Number.isInteger(mins) || mins < 1 || mins > 1440 || !date || date > localDate()) return;
    setLogs((prev) => [
      { id: crypto.randomUUID(), date, app: app.trim(), category, minutes: mins },
      ...prev,
    ]);
    setApp("");
  };

  const today = new Date();
  const rangeStart = range === "all" ? "0000-01-01" : localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - Number(range) + 1));
  const filteredLogs = range === "all" ? logs : logs.filter((log) => log.date >= rangeStart && log.date <= localDate(today));
  const totalMin = filteredLogs.reduce((s, l) => s + l.minutes, 0);
  const categoryTotals = filteredLogs.reduce<Record<string, number>>((totals, log) => { totals[log.category] = (totals[log.category] ?? 0) + log.minutes; return totals; }, {});
  const dailyUsage = usageByDay(filteredLogs);
  const maxCategoryMinutes = Math.max(1, ...Object.values(categoryTotals));
  const exportLogs = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Date", "App or site", "Category", "Minutes"], ...filteredLogs.map((log) => [log.date, log.app, log.category, String(log.minutes)])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `lycium-screen-time-${range === "all" ? "all" : range + "-days"}.csv`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="utility-chemistry screen-time-journal" inert={!hydrated}>
      <section className="screen-time-summary">
        <header><div><h3>Screen time</h3><span>{range === "all" ? "All time" : `Past ${range} days`} · {filteredLogs.length} entries</span></div><div className="utility-chip-row"><button type="button" className="utility-chip" aria-pressed={range === "7"} onClick={() => setRange("7")}>7 days</button><button type="button" className="utility-chip" aria-pressed={range === "30"} onClick={() => setRange("30")}>30 days</button><button type="button" className="utility-chip" aria-pressed={range === "all"} onClick={() => setRange("all")}>All</button><button type="button" className="utility-chip" onClick={exportLogs} disabled={!filteredLogs.length}><Download size={14} /> Export period</button></div></header>
        <strong className="screen-time-total">
          {Math.floor(totalMin / 60)}h {totalMin % 60}m
        </strong>
        <div className="screen-category-bars">{Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]).map(([name, value]) => <div key={name}><span>{name}</span><div role="progressbar" aria-label={`${name} minutes`} aria-valuemin={0} aria-valuemax={maxCategoryMinutes} aria-valuenow={value}><i style={{ width: `${(value / maxCategoryMinutes) * 100}%` }} /></div><strong>{Math.floor(value / 60)}h {value % 60}m</strong></div>)}</div>
        {dailyUsage.length > 0 && <details>
          <summary>Daily totals ({dailyUsage.length} logged {dailyUsage.length === 1 ? "day" : "days"})</summary>
          <div className="utility-list-card">
            {dailyUsage.map(day => <div key={day.date} className="utility-list-row"><span>{day.date}</span><strong>{Math.floor(day.minutes / 60)}h {day.minutes % 60}m</strong></div>)}
          </div>
        </details>}
      </section>

      <form onSubmit={addLog} className="screen-time-form">
        <label className="utility-chem-field"><span>Usage date</span><input type="date" required max={hydrated ? localDate() : undefined} value={date} onChange={e => setDate(e.target.value)}/></label>
        <input
          type="text"
          disabled={!hydrated}
          aria-label="App or site"
          placeholder="App or site (e.g. YouTube)"
          value={app}
          onChange={(e) => setApp(e.target.value)}
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ScreenLog["category"])}
          aria-label="Usage category"
        >
          <option value="Social">Social</option>
          <option value="Entertainment">Entertainment</option>
          <option value="Study/Work">Study/Work</option>
          <option value="Other">Other</option>
        </select>
        <input
          type="number"
          aria-label="Minutes used"
          min={1}
          max={1440}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          placeholder="Min"
        />
        <button type="submit" className="utility-primary-button" disabled={!hydrated || !app.trim() || !Number.isInteger(Number(minutes)) || Number(minutes) < 1 || Number(minutes) > 1440 || !date || date > localDate()}>
          Log
        </button>
      </form>

      <section className="screen-time-ledger">
        <h3>Usage entries</h3>
        {filteredLogs.length === 0 && (
          <p className="screen-time-empty">No screen time entries in this period.</p>
        )}
        <UtilityListSearch value={listQuery} onChange={setListQuery} count={filteredLogs.filter(item => matchesUtilitySearch(listQuery, item.app, item.category)).length} label="Usage entries search"/>
          {filteredLogs.filter(item => matchesUtilitySearch(listQuery, item.app, item.category)).map((l) => (
          <article key={l.id} className="screen-time-row">
            <div><strong>{l.app}</strong><span>{l.category} · {l.date}</span></div>
            <div><strong>{l.minutes}m</strong>
              <button type="button" className="screen-time-remove" aria-label={`Edit ${l.app} entry`} onClick={() => setEditing({ ...l })}><Pencil size={14}/></button>
              <button
                type="button"
                onClick={() => setLogs((prev) => prev.filter((x) => x.id !== l.id))}
                className="screen-time-remove"
                aria-label={`Remove ${l.app} entry`}
              >
                <Trash2 size={14} />
              </button>
            </div>
            {editing?.id === l.id && <form className="planner-inline-edit" onSubmit={event => { event.preventDefault(); if (!editing.app.trim() || !editing.date || editing.date > localDate() || !Number.isInteger(editing.minutes) || editing.minutes < 1 || editing.minutes > 1440) return; setLogs(current => current.map(entry => entry.id === editing.id ? { ...editing, app: editing.app.trim() } : entry)); setEditing(null); }}><label>App or site<input required maxLength={100} value={editing.app} onChange={event => setEditing({ ...editing, app: event.target.value })}/></label><label>Usage date<input required type="date" max={localDate()} value={editing.date} onChange={event => setEditing({ ...editing, date: event.target.value })}/></label><label>Minutes<input required type="number" min={1} max={1440} step={1} value={editing.minutes} onChange={event => setEditing({ ...editing, minutes: Number(event.target.value) })}/></label><label>Category<select value={editing.category} onChange={event => setEditing({ ...editing, category: event.target.value as ScreenLog["category"] })}>{["Social", "Entertainment", "Study/Work", "Other"].map(value => <option key={value}>{value}</option>)}</select></label><button type="submit">Save entry</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></form>}
          </article>
        ))}
      </section>
    </div>
  );
}
