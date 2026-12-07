"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { addAcademicEvent, DEFAULT_ACADEMIC_PLANNER, eventsOnDate, formatAcademicTime, removeAcademicEvent, updateSemester } from "./academicPlannerModel";
import type { AcademicEvent, AcademicPlannerData } from "./academicPlannerModel";

const STORAGE_KEY = "lycium-academic-planner-v1";
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const readData = (): AcademicPlannerData => {
  try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as AcademicPlannerData | null; return value && Array.isArray(value.events) && typeof value.semesterStart === "string" && typeof value.semesterEnd === "string" ? value : DEFAULT_ACADEMIC_PLANNER; } catch { return DEFAULT_ACADEMIC_PLANNER; }
};

export function AcademicPlannerUtility() {
  const [data, setData] = useState(DEFAULT_ACADEMIC_PLANNER);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState(localDate(new Date()));
  const [month, setMonth] = useState(() => { const date = new Date(); return new Date(date.getFullYear(), date.getMonth(), 1); });
  const [title, setTitle] = useState("");
  const [course, setCourse] = useState("");
  const [kind, setKind] = useState<AcademicEvent["kind"]>("deadline");
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [error, setError] = useState("");

  useEffect(() => { setData(readData()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Keep this planning session usable. */ } } }, [data, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readData()); if (event.key === `${STORAGE_KEY}:selected-date` && event.newValue) { setSelected(event.newValue); setMonth(new Date(`${event.newValue}T12:00:00`)); } }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), index - offset + 1));
  }, [month]);
  const selectedEvents = eventsOnDate(data, selected);
  const setSemester = (startDate: string, endDate: string) => setData(current => updateSemester(current, startDate, endDate));
  const addEvent = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parse = (value: string) => { const [hour, minute] = value.split(":").map(Number); return hour * 60 + minute; };
    const item: AcademicEvent = { id: crypto.randomUUID(), title, course, date: selected, startMinute: allDay ? null : parse(start), endMinute: allDay ? null : parse(end), kind };
    const next = addAcademicEvent(data, item);
    if (next === data) { setError("Enter a title and a valid time range."); return; }
    setData(next); setTitle(""); setError("");
  };
  const changeMonth = (delta: number) => setMonth(current => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  const selectDay = (date: string) => { setSelected(date); try { localStorage.setItem(`${STORAGE_KEY}:selected-date`, date); } catch { /* Selection remains available for this session. */ } };
  useEffect(() => { if (!loaded) return; try { const stored = localStorage.getItem(`${STORAGE_KEY}:selected-date`); if (stored && /^\d{4}-\d{2}-\d{2}$/.test(stored)) { setSelected(stored); setMonth(new Date(`${stored}T12:00:00`)); } } catch { /* Ignore unavailable browser storage. */ } }, [loaded]);

  return <section className="academic-planner" aria-label="Academic Planner" aria-busy={!loaded}>
    <header className="academic-planner-header"><div><span><CalendarDays size={18}/> Semester calendar</span><p>Keep classes, assignment deadlines, and study sessions in one academic calendar.</p></div></header>
    <section className="academic-semester" aria-label="Semester dates"><strong>Semester</strong><label>Starts<input aria-label="Semester start" type="date" value={data.semesterStart} onChange={event => setData(current => ({ ...current, semesterStart: event.target.value }))}/></label><label>Ends<input aria-label="Semester end" type="date" value={data.semesterEnd} onChange={event => setData(current => ({ ...current, semesterEnd: event.target.value }))}/></label></section>
    <div className="academic-calendar">
      <div className="academic-calendar-toolbar"><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={17}/></button><h2>{month.toLocaleDateString([], { month: "long", year: "numeric" })}</h2><button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={17}/></button><button type="button" className="academic-today" onClick={() => { const now = new Date(); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); selectDay(localDate(now)); }}>Today</button></div>
      <div className="academic-calendar-grid" role="grid" aria-label="Month calendar"><div className="academic-weekdays" role="row">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day => <span role="columnheader" key={day}>{day}</span>)}</div><div className="academic-days">{days.map(day => { const key = localDate(day); const count = eventsOnDate(data, key).length; return <div role="gridcell" key={key}><button type="button" aria-label={`${day.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}${count ? `, ${count} events` : ""}`} aria-pressed={selected === key} className={`${day.getMonth() !== month.getMonth() ? "is-outside" : ""}${selected === key ? " is-selected" : ""}`} onClick={() => selectDay(key)}><span>{day.getDate()}</span>{count > 0 && <i aria-hidden="true">{count > 3 ? "3+" : "•"}</i>}</button></div>; })}</div></div>
    </div>
    <section className="academic-day" aria-label="Selected day events"><div className="academic-day-heading"><h2>{new Date(`${selected}T12:00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</h2><span>{selectedEvents.length} {selectedEvents.length === 1 ? "event" : "events"}</span></div>
      {!loaded ? <p role="status">Loading your calendar…</p> : selectedEvents.length === 0 ? <p className="academic-empty">Nothing scheduled. Add a class, deadline, or study session.</p> : <ul className="academic-event-list">{selectedEvents.map(item => <li key={item.id}><span className={`academic-kind kind-${item.kind}`}>{item.kind}</span><div><strong>{item.title}</strong><span>{[item.course, formatAcademicTime(item.startMinute, item.endMinute)].filter(Boolean).join(" · ")}</span></div><button type="button" aria-label={`Delete ${item.title}`} onClick={() => setData(current => removeAcademicEvent(current,item.id))}><Trash2 size={15}/></button></li>)}</ul>}
    </section>
    <form className="academic-event-form" onSubmit={addEvent}><h3>Add to calendar</h3><label>Title<input aria-label="Event title" value={title} onChange={event => setTitle(event.target.value)} placeholder="Biology lecture or lab report due" required maxLength={100}/></label><label>Course or category<input aria-label="Course or category" value={course} onChange={event => setCourse(event.target.value)} placeholder="Biology 101" maxLength={60}/></label><label>Type<select aria-label="Event type" value={kind} onChange={event => setKind(event.target.value as AcademicEvent["kind"])}><option value="class">Class</option><option value="deadline">Deadline</option><option value="study">Study</option></select></label><label className="academic-all-day"><input type="checkbox" checked={allDay} onChange={event => setAllDay(event.target.checked)}/> All day</label>{!allDay && <><label>Start<input aria-label="Event start" type="time" value={start} onChange={event => setStart(event.target.value)} required/></label><label>End<input aria-label="Event end" type="time" value={end} onChange={event => setEnd(event.target.value)} required/></label></>}<button type="submit">Add event</button>{error && <p role="alert">{error}</p>}</form>
    <footer>Calendar and semester dates are saved on this device. Use Task Manager for checklists and Timeboxing Planner for detailed daily focus blocks.</footer>
  </section>;
}
