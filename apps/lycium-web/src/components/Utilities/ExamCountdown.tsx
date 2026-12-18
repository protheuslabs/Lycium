"use client";

import { UtilitySnapshot } from "./UtilitySnapshot";

import { useEffect, useState } from "react";
import { CalendarClock, Trash2 } from "lucide-react";
import { buildExamCalendarEvent, createExamCountdown, DEFAULT_EXAM_COUNTDOWNS, getExamCountdownParts, getExamUrgency, removeExamCountdown } from "./examCountdownModel";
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
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setData(readExams()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Keep this session usable if browser storage is unavailable. */ } } }, [data, loaded]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readExams()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const addExam = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entry: ExamCountdownEntry = { id: crypto.randomUUID(), title, startsAt: new Date(startsAt).toISOString(), createdAt: Date.now() };
    setData(current => createExamCountdown(current, entry)); setTitle(""); setStartsAt("");
  };

  const exportExam = (exam: ExamCountdownEntry) => {
    const url = URL.createObjectURL(new Blob([buildExamCalendarEvent(exam, Date.now())], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "exam-reminder.ics"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <section className="exam-countdown" aria-label="Exam Countdown" aria-busy={!loaded}>
      <UtilitySnapshot title="Upcoming exams" lines={data.exams.filter(e => Date.parse(e.startsAt) > now).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)).map(e => `${e.title} · ${formatTarget(e.startsAt)}`)}/>
    <header><div><span><CalendarClock size={18}/> Exam countdowns</span><p>Keep upcoming exams in view and give yourself time to prepare.</p></div></header>
    <form className="exam-countdown-form" onSubmit={addExam}>
      <label><span>Exam name</span><input aria-label="Exam name" placeholder="e.g. Organic chemistry final" value={title} onChange={event => setTitle(event.target.value)} required maxLength={100}/></label>
      <label><span>Date and time</span><input aria-label="Exam date and time" type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} required min={new Date().toISOString().slice(0, 16)}/></label>
      <button type="submit">Add exam</button>
    </form>
    {data.exams.length > 0 && <ol className="exam-timeline" aria-label="Upcoming exam timeline">{data.exams.slice(0, 5).map((exam, index) => {
      const urgency = getExamUrgency(exam.startsAt, now);
      return <li key={exam.id} className={`exam-milestone is-${urgency}${index === 0 ? " is-next" : ""}`}><span className="exam-milestone-marker" aria-hidden="true"/><div><strong>{exam.title}</strong><small>{formatTarget(exam.startsAt)}</small></div><em>{urgency === "soon" ? "Under 24 hours" : urgency === "this-week" ? "This week" : urgency === "later" ? "Later" : "Passed"}</em></li>;
    })}</ol>}
    {!loaded ? <p role="status">Loading your exams…</p> : data.exams.length === 0 ? <div className="exam-countdown-empty"><CalendarClock size={20}/><p>No exams added yet. Add a date to start your countdown.</p></div> : <div className="exam-countdown-list" aria-live="polite">{data.exams.map(exam => {
      const countdown = getExamCountdownParts(exam.startsAt, now);
      return <article key={exam.id} className={`exam-countdown-card is-${getExamUrgency(exam.startsAt, now)}`}><div><h3>{exam.title}</h3><p>{formatTarget(exam.startsAt)}</p></div><strong className={countdown.past ? "is-past" : ""}>{!countdown.valid ? "Check date" : countdown.past ? "Exam time passed" : <><span>{countdown.days}<small>d</small></span><span>{countdown.hours}<small>h</small></span><span>{countdown.minutes}<small>m</small></span><em>remaining</em></>}</strong><button type="button" aria-label={`Add ${exam.title} to calendar`} onClick={() => exportExam(exam)}>Calendar</button><button type="button" aria-label={`Delete ${exam.title}`} onClick={() => setData(current => removeExamCountdown(current, exam.id))}><Trash2 size={16}/></button></article>;
    })}</div>}
    <footer>Exam dates are saved on this device. Add a reminder in your calendar for notifications.</footer>
  </section>;
}
