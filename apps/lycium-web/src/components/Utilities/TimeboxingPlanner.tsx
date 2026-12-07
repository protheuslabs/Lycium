"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, Clock3, Trash2 } from "lucide-react";
import { addTimebox, DEFAULT_TIMEBOX_DATA, formatTimeboxMinute, parseTimeInput, removeTimebox, selectTimeboxes, toggleTimebox } from "./timeboxingModel";
import type { TimeboxData } from "./timeboxingModel";

const STORAGE_KEY = "lycium-timeboxes-v1";
const SELECTED_DATE_KEY = "lycium-timeboxes-selected-date-v1";
const today = () => new Date().toLocaleDateString("en-CA");

function readTimeboxes(): TimeboxData {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<TimeboxData> | null;
    if (!parsed || !Array.isArray(parsed.blocks)) return DEFAULT_TIMEBOX_DATA;
    return { blocks: parsed.blocks.filter(block => block && typeof block.id === "string" && typeof block.title === "string" && typeof block.date === "string" && Number.isInteger(block.startMinute) && Number.isInteger(block.endMinute) && typeof block.done === "boolean") };
  } catch { return DEFAULT_TIMEBOX_DATA; }
}

export function TimeboxingPlannerUtility() {
  const [data, setData] = useState<TimeboxData>(DEFAULT_TIMEBOX_DATA);
  const [loaded, setLoaded] = useState(false);
  const [date, setDate] = useState(today);
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [error, setError] = useState("");
  useEffect(() => { setData(readTimeboxes()); try { setDate(localStorage.getItem(SELECTED_DATE_KEY) || today()); } catch { setDate(today()); } setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Remain usable in this session if storage is unavailable. */ } } }, [data, loaded]);
  useEffect(() => { if (loaded) { try { localStorage.setItem(SELECTED_DATE_KEY, date); } catch { /* Keep the selected day for this session. */ } } }, [date, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readTimeboxes()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const blocks = useMemo(() => selectTimeboxes(data, date), [data, date]);
  const addBlock = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const startMinute = parseTimeInput(start); const endMinute = parseTimeInput(end);
    if (startMinute === null || endMinute === null || endMinute <= startMinute) { setError("Choose an end time after the start time."); return; }
    const next = addTimebox(data, { id: crypto.randomUUID(), title, date, startMinute, endMinute, done: false });
    if (next === data) { setError("That time overlaps another block, or the title is empty."); return; }
    setData(next); setTitle(""); setError("");
  };

  return <section className="timeboxing-planner" aria-label="Timeboxing Planner" aria-busy={!loaded}>
    <header><div><span><CalendarDays size={18}/> Daily timebox</span><p>Give focused work a place in your day. Blocks on the same day cannot overlap.</p></div></header>
    <label className="timeboxing-date"><span>Planning day</span><input aria-label="Planning day" type="date" value={date} onChange={event => setDate(event.target.value)}/></label>
    <form className="timeboxing-form" onSubmit={addBlock}>
      <label><span>Task or activity</span><input aria-label="Task or activity" placeholder="Read chapter 4" value={title} onChange={event => setTitle(event.target.value)} required maxLength={100}/></label>
      <label><span>Start</span><input aria-label="Start time" type="time" value={start} onChange={event => setStart(event.target.value)} required/></label>
      <label><span>End</span><input aria-label="End time" type="time" value={end} onChange={event => setEnd(event.target.value)} required/></label>
      <button type="submit">Add time block</button>
    </form>
    {error && <p className="timeboxing-error" role="alert">{error}</p>}
    {!loaded ? <p role="status">Loading your plan…</p> : blocks.length === 0 ? <div className="timeboxing-empty"><Clock3 size={20}/><p>No blocks planned for this day yet.</p></div> : <ol className="timeboxing-list" aria-live="polite">{blocks.map(block => <li key={block.id} className={block.done ? "is-done" : ""}><button type="button" className="timeboxing-complete" aria-label={`${block.done ? "Reopen" : "Complete"} ${block.title}`} aria-pressed={block.done} onClick={() => setData(current => toggleTimebox(current, block.id))}>{block.done && <Check size={14}/>}</button><div><strong>{block.title}</strong><span>{formatTimeboxMinute(block.startMinute)}–{formatTimeboxMinute(block.endMinute)}</span></div><button type="button" className="timeboxing-delete" aria-label={`Delete ${block.title}`} onClick={() => setData(current => removeTimebox(current, block.id))}><Trash2 size={15}/></button></li>)}</ol>}
    <footer>Plans are saved on this device and are not synced with course schedules or Pomodoro tasks.</footer>
  </section>;
}
