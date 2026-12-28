"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Pencil, Trash2 } from "lucide-react";
import { createExamCountdown, DEFAULT_EXAM_COUNTDOWNS, getExamCountdownParts, getExamUrgency, localExamInputValue, removeExamCountdown, upcomingExamCountdowns, updateExamCountdown } from "./examCountdownModel";
import "./examCountdownEditing.css";
import type { ExamCountdown as ExamCountdownEntry, ExamCountdownData } from "./examCountdownModel";

const STORAGE_KEY = "lycium-exam-countdowns-v1";

function readExams(): ExamCountdownData {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<ExamCountdownData> | null;
    return value && Array.isArray(value.exams) ? { exams: value.exams.filter(item => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.startsAt === "string" && Number.isFinite(item.createdAt)) } : DEFAULT_EXAM_COUNTDOWNS;
  } catch { return DEFAULT_EXAM_COUNTDOWNS; }
}

function formatTarget(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid date" : date.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function ExamCountdownUtility() {
  const [data, setData] = useState<ExamCountdownData>(DEFAULT_EXAM_COUNTDOWNS);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [editing, setEditing] = useState<{ id: string; title: string; startsAt: string } | null>(null);
  const [error, setError] = useState("");
  const [removed, setRemoved] = useState<ExamCountdownEntry | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setData(readExams()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Keep this session usable if browser storage is unavailable. */ } } }, [data, loaded]);
  useEffect(() => { const tick = () => setNow(Date.now()); const timer = window.setInterval(tick, 60_000); window.addEventListener("focus", tick); return () => { window.clearInterval(timer); window.removeEventListener("focus", tick); }; }, []);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readExams()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const addExam = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const date = new Date(startsAt);
    if (!title.trim() || !Number.isFinite(date.getTime()) || date.getTime() < Date.now() - 60_000) { setError("Enter an exam name and a valid upcoming date."); return; }
    const entry: ExamCountdownEntry = { id: crypto.randomUUID(), title, startsAt: date.toISOString(), createdAt: Date.now() };
    setData(current => createExamCountdown(current, entry)); setTitle(""); setStartsAt(""); setError("");
  };

  const saveExam = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    const date = new Date(editing.startsAt);
    if (!editing.title.trim() || !Number.isFinite(date.getTime())) { setError("Enter an exam name and a valid date."); return; }
    setData(current => updateExamCountdown(current, editing.id, editing.title, date.toISOString()));
    setEditing(null); setError("");
  };
  const upcoming = upcomingExamCountdowns(data.exams, now);
  return <section className="exam-countdown" aria-label="Exam Countdown" aria-busy={!loaded}>
    <header><div><span><CalendarClock size={18}/> Exam countdowns</span><p>Keep upcoming exams in view and give yourself time to prepare.</p></div></header>
    <form className="exam-countdown-form" onSubmit={addExam}>
      <label><span>Exam name</span><input aria-label="Exam name" placeholder="e.g. Organic chemistry final" value={title} onChange={event => setTitle(event.target.value)} required maxLength={100}/></label>
      <label><span>Date and time</span><input aria-label="Exam date and time" type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} required min={loaded ? localExamInputValue(now) : undefined}/></label>
      <button type="submit">Add exam</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {removed && <p role="status">Deleted {removed.title}. <button type="button" onClick={() => { setData(current => current.exams.some(exam => exam.id === removed.id) ? current : createExamCountdown(current, removed)); setRemoved(null); }}>Undo delete</button></p>}
    {upcoming.length > 0 && <ol className="exam-timeline" aria-label="Upcoming exam timeline">{upcoming.map((exam, index) => {
      const urgency = getExamUrgency(exam.startsAt, now);
      return <li key={exam.id} className={`exam-milestone is-${urgency}${index === 0 ? " is-next" : ""}`}><span className="exam-milestone-marker" aria-hidden="true"/><div><strong>{exam.title}</strong><small>{formatTarget(exam.startsAt)}</small></div><em>{urgency === "soon" ? "Under 24 hours" : urgency === "this-week" ? "This week" : urgency === "later" ? "Later" : "Passed"}</em></li>;
    })}</ol>}
    {loaded && data.exams.length > 0 && upcoming.length === 0 && <p role="status">No upcoming exams.</p>}
    {!loaded ? <p role="status">Loading your exams…</p> : data.exams.length === 0 ? <div className="exam-countdown-empty"><CalendarClock size={20}/><p>No exams added yet. Add a date to start your countdown.</p></div> : <div className="exam-countdown-list" aria-live="polite">{data.exams.map(exam => {
      const countdown = getExamCountdownParts(exam.startsAt, now);
      return <article key={exam.id} className={`exam-countdown-card is-${getExamUrgency(exam.startsAt, now)}`}><div><h3>{exam.title}</h3><p>{formatTarget(exam.startsAt)}</p></div><strong className={countdown.past ? "is-past" : ""}>{!countdown.valid ? "Check date" : countdown.past ? "Exam time passed" : <><span>{countdown.days}<small>d</small></span><span>{countdown.hours}<small>h</small></span><span>{countdown.minutes}<small>m</small></span><em>remaining</em></>}</strong><div className="exam-card-actions"><button type="button" aria-label={`Edit ${exam.title}`} onClick={() => {
        const timestamp = Date.parse(exam.startsAt);
        setEditing({ id: exam.id, title: exam.title, startsAt: Number.isFinite(timestamp) ? localExamInputValue(timestamp) : "" }); setError("");
      }}><Pencil size={16}/></button><button type="button" aria-label={`Delete ${exam.title}`} onClick={() => { setRemoved(exam); setData(current => removeExamCountdown(current, exam.id)); if (editing?.id === exam.id) setEditing(null); }}><Trash2 size={16}/></button></div>
      {editing?.id === exam.id && <form className="exam-countdown-form exam-edit-form" onSubmit={saveExam}>
        <label><span>Edit exam name</span><input required maxLength={100} value={editing.title} onChange={event => setEditing({ ...editing, title: event.target.value })}/></label>
        <label><span>Edit exam date and time</span><input required type="datetime-local" value={editing.startsAt} onChange={event => setEditing({ ...editing, startsAt: event.target.value })}/></label>
        <button type="submit">Save exam</button><button type="button" onClick={() => { setEditing(null); setError(""); }}>Cancel</button>
      </form>}</article>;
    })}</div>}
    <footer>Exam dates are saved on this device. Add a reminder in your calendar for notifications.</footer>
  </section>;
}
