"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Trash2 } from "lucide-react";
import { createExamCountdown, DEFAULT_EXAM_COUNTDOWNS, getExamCountdownParts, getExamUrgency, removeExamCountdown } from "./examCountdownModel";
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
function localDateTimeInputMin(now: number) { return new Date(now - new Date(now).getTimezoneOffset() * 60_000).toISOString().slice(0, 16); }

export function ExamCountdownUtility() {
  const [data, setData] = useState<ExamCountdownData>(DEFAULT_EXAM_COUNTDOWNS);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [now, setNow] = useState(0);
  const [filter, setFilter] = useState<"upcoming"|"past"|"all">("upcoming");
  useEffect(() => { setData(readExams()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Keep this session usable if browser storage is unavailable. */ } } }, [data, loaded]);
  useEffect(() => { const initial = window.setTimeout(() => setNow(Date.now()), 0); const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => { window.clearTimeout(initial); window.clearInterval(timer); }; }, []);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readExams()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const addExam = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entry: ExamCountdownEntry = { id: crypto.randomUUID(), title, startsAt: new Date(startsAt).toISOString(), createdAt: Date.now() };
    setData(current => createExamCountdown(current, entry)); setTitle(""); setStartsAt("");
  };
  const visibleExams = data.exams.filter(exam => filter === "all" || (filter === "past" ? Date.parse(exam.startsAt) <= now : Date.parse(exam.startsAt) > now));

  return <section className="exam-countdown" aria-label="Exam Countdown" aria-busy={!loaded}>
    <header><div><span><CalendarClock size={18}/> Exam countdowns</span><p>Keep upcoming exams in view and give yourself time to prepare.</p></div></header>
    <form className="exam-countdown-form" onSubmit={addExam}>
      <label><span>Exam name</span><input aria-label="Exam name" placeholder="e.g. Organic chemistry final" value={title} onChange={event => setTitle(event.target.value)} required maxLength={100}/></label>
      <label><span>Date and time</span><input aria-label="Exam date and time" type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} required min={localDateTimeInputMin(now)}/></label>
      <button type="submit">Add exam</button>
    </form>
    {data.exams.length > 0 && <div className="exam-countdown-results-heading"><h2>{filter === "upcoming" ? "Next up" : filter === "past" ? "Past exams" : "All exams"}</h2><label><span>Show</span><select aria-label="Filter exams" value={filter} onChange={event=>setFilter(event.target.value as typeof filter)}><option value="upcoming">Upcoming</option><option value="past">Past</option><option value="all">All</option></select></label></div>}
    {!loaded ? <p role="status">Loading your exams…</p> : data.exams.length === 0 ? <div className="exam-countdown-empty"><CalendarClock size={20}/><p>No exams added yet. Add a date to start your countdown.</p></div> : visibleExams.length === 0 ? <p className="exam-countdown-empty" role="status">No exams match this date range.</p> : <div className="exam-countdown-list" aria-live="polite">{visibleExams.map(exam => {
      const countdown = getExamCountdownParts(exam.startsAt, now);
      return <article key={exam.id} className={`exam-countdown-card is-${getExamUrgency(exam.startsAt, now)}`}><div><h3>{exam.title}</h3><p>{formatTarget(exam.startsAt)}</p></div><strong className={countdown.past ? "is-past" : ""}>{!countdown.valid ? "Check date" : countdown.past ? "Exam time passed" : <><span>{countdown.days}<small>d</small></span><span>{countdown.hours}<small>h</small></span><span>{countdown.minutes}<small>m</small></span><em>remaining</em></>}</strong><button type="button" aria-label={`Delete ${exam.title}`} onClick={() => setData(current => removeExamCountdown(current, exam.id))}><Trash2 size={16}/></button></article>;
    })}</div>}
    <footer>Exam dates are saved on this device. Add a reminder in your calendar for notifications.</footer>
  </section>;
}
