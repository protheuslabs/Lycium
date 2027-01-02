"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Flame, Pencil, Plus, Trash2 } from "lucide-react";
import { addHabit, DEFAULT_HABIT_DATA, getHabitRecentSummary, getHabitStreak, getHabitBestStreak, localDateKey, removeHabit, renameHabit, toggleHabitDate } from "./habitModel";
import { restoreBusinessRecord } from "./dec30BusinessModel";
import type { Habit, HabitData } from "./habitModel";
import "./studyTrackerRefinements.css";

const STORAGE_KEY = "lycium-habits-v1";
function readHabits(): HabitData {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<HabitData> | null;
    if (!value || !Array.isArray(value.habits)) return DEFAULT_HABIT_DATA;
    return { habits: value.habits.filter(habit => habit && typeof habit.id === "string" && typeof habit.title === "string" && Number.isFinite(habit.createdAt) && Array.isArray(habit.completedDates) && habit.completedDates.every(date => typeof date === "string")) };
  } catch { return DEFAULT_HABIT_DATA; }
}
function shiftDate(date: Date, delta: number) { const shifted = new Date(date); shifted.setDate(shifted.getDate() + delta); return shifted; }
function dayLabel(date: Date) { return date.toLocaleDateString([], { weekday: "short" }); }

export function HabitTrackerUtility() {
  const [data, setData] = useState<HabitData>(DEFAULT_HABIT_DATA);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [removed, setRemoved] = useState<{ item: Habit; index: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [now, setNow] = useState(() => new Date());
  const today = localDateKey(now);
  const [weeksBack, setWeeksBack] = useState(0);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => shiftDate(now, index - 6 - weeksBack * 7)), [today, weeksBack]);
  useEffect(() => { setData(readHabits()); setNow(new Date()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Keep this tab usable if storage is unavailable. */ } } }, [data, loaded]);
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) { setData(readHabits()); setRemoved(null); } }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setData(current => addHabit(current, title, crypto.randomUUID(), Date.now())); setTitle("");
  };

  return <section className="habit-tracker" aria-label="Habit Tracker" aria-busy={!loaded}>
    <header><div><span><Flame size={18}/> Daily habits</span><p>Build a routine with small check-ins. Progress is saved on this device.</p></div></header>
    <form className="habit-create" onSubmit={submit}><label><span>New habit</span><input aria-label="New habit" placeholder="Read for 20 minutes" value={title} onChange={event => setTitle(event.target.value)} required maxLength={80}/></label><button type="submit" disabled={!loaded}><Plus size={15}/> Add habit</button></form>
    {removed && <button type="button" className="utility-chip" onClick={() => { setData(current => ({ habits: restoreBusinessRecord(current.habits, removed) })); setRemoved(null); }}>Undo deletion of {removed.item.title}</button>}
    {!loaded ? <p role="status">Loading your habits…</p> : data.habits.length === 0 ? <div className="habit-empty"><Flame size={20}/><p>No habits yet. Add one small routine to get started.</p></div> : <><div className="utility-row-actions" style={{ flexWrap: "wrap" }}><button type="button" className="utility-chip" onClick={() => setWeeksBack(value => value + 1)}>Previous 7 days</button><span role="status" aria-label="Habit history range">{localDateKey(weekDays[0])} – {localDateKey(weekDays[6])}</span><button type="button" className="utility-chip" disabled={weeksBack === 0} onClick={() => setWeeksBack(value => Math.max(0, value - 1))}>Next 7 days</button><button type="button" className="utility-chip" disabled={weeksBack === 0} onClick={() => setWeeksBack(0)}>Today</button></div><div className="habit-week-head" aria-hidden="true"><span>Habit</span>{weekDays.map(date => <span key={localDateKey(date)}>{dayLabel(date)}<small>{date.getDate()}</small></span>)}<span>7 days</span><span>Run</span></div><ul className="habit-list" aria-live="polite">{data.habits.map(habit => {
      const streak = getHabitStreak(habit, today); const weekCount = weekDays.filter(date => habit.completedDates.includes(localDateKey(date))).length;
      return <li className="habit-row" key={habit.id}><button type="button" className="habit-edit-name" aria-label={`Edit ${habit.title}`} onClick={() => { setEditing(habit.id); setEditTitle(habit.title); }}><strong>{habit.title}</strong><Pencil size={11}/></button>{weekDays.map(date => { const key = localDateKey(date); const checked = habit.completedDates.includes(key); return <button type="button" key={key} className="habit-day-check" aria-label={`${checked ? "Undo" : "Mark"} ${habit.title} ${date.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}`} aria-pressed={checked} onClick={() => setData(current => toggleHabitDate(current, habit.id, key))}>{checked && <Check size={14}/>}</button>; })}<span className="habit-week-total" aria-label="Check-ins in visible range">{weekCount}/7</span><span className="habit-streak"><Flame size={14}/>{streak}d</span><button type="button" className="habit-delete" aria-label={`Delete ${habit.title}`} onClick={() => { setRemoved({ item: habit, index: data.habits.findIndex(item => item.id === habit.id) }); if (editing === habit.id) setEditing(null); setData(current => removeHabit(current, habit.id)); }}><Trash2 size={15}/></button>{editing === habit.id && <form className="study-tracker-edit habit-edit-form" onSubmit={event => { event.preventDefault(); if (!editTitle.trim()) return; setData(current => renameHabit(current, habit.id, editTitle)); setEditing(null); }}>
        <label>Habit name<input autoFocus value={editTitle} onChange={event => setEditTitle(event.target.value)} required maxLength={80}/></label>
        <div><button type="submit">Save habit</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></div>
      </form>}</li>;
    })}</ul><details className="habit-month-summary"><summary>Monthly heatmap</summary><div className="habit-month-grid" role="group" aria-label="Recent habit completion history">{data.habits.map(habit => {  const month = getHabitRecentSummary(habit, today);  return <div key={habit.id} className="habit-month-row"><strong>{habit.title}</strong><div className="habit-month-weeks">{month.map(item => <span key={item.date} title={`${item.date}: ${item.complete ? "Complete" : "Not checked in"}`} className={item.complete ? "is-complete" : ""}/>)}</div><small>{month.filter(item => item.complete).length}/35 · Best streak: {getHabitBestStreak(habit, today)}d</small></div>;})}</div><small>Past 35 calendar days through today.</small></details></>}
    <footer>Daily streaks continue through today, or through yesterday if today’s check-in is still open. Goal minutes are tracked in Pomodoro.</footer>
  </section>;
}
