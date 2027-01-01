"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { addAcademicEvent, DEFAULT_ACADEMIC_PLANNER, degreeProgress, expandRecurringClass, eventsOnDate, formatAcademicTime, removeAcademicEvent, weeklyWorkload } from "./academicPlannerModel";
import type { AcademicEvent, AcademicPlannerData } from "./academicPlannerModel";

const STORAGE_KEY = "lycium-academic-planner-v1";
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const readData = (): AcademicPlannerData => {
  try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<AcademicPlannerData> | null; if (!value || !Array.isArray(value.events)) return DEFAULT_ACADEMIC_PLANNER; const requirements = Array.isArray(value.degreeRequirements) ? value.degreeRequirements.filter(item => item && typeof item.id === "string" && typeof item.name === "string" && Number.isFinite(item.requiredCredits) && item.requiredCredits > 0 && Number.isFinite(item.completedCredits) && item.completedCredits >= 0).map(item => ({ ...item, completedCredits: Math.min(item.completedCredits, item.requiredCredits) })) : []; return { ...DEFAULT_ACADEMIC_PLANNER, ...value, semesterStart: typeof value.semesterStart === "string" ? value.semesterStart : "", semesterEnd: typeof value.semesterEnd === "string" ? value.semesterEnd : "", degreeName: typeof value.degreeName === "string" ? value.degreeName : "", degreeRequirements: requirements }; } catch { return DEFAULT_ACADEMIC_PLANNER; }
};

export function AcademicPlannerUtility() {
  const [data, setData] = useState(DEFAULT_ACADEMIC_PLANNER);
  const [loaded, setLoaded] = useState(false);
  // A static build can be served weeks later or in another time zone. Keep
  // server and initial client output stable until the browser date is known.
  const [selected, setSelected] = useState("2000-01-01");
  const [month, setMonth] = useState(() => new Date(2000, 0, 1));
  const [title, setTitle] = useState("");
  const [course, setCourse] = useState("");
  const [kind, setKind] = useState<AcademicEvent["kind"]>("deadline");
  const [allDay, setAllDay] = useState(true);
  const [recurrence, setRecurrence] = useState<"none" | "weekly" | "biweekly">("none");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [error, setError] = useState("");

  useEffect(() => {
    const now = new Date();
    let date = localDate(now);
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY}:selected-date`);
      if (stored && /^\d{4}-\d{2}-\d{2}$/.test(stored) && localDate(new Date(`${stored}T12:00:00`)) === stored) date = stored;
    } catch { /* Use the current local date when storage is unavailable. */ }
    const day = new Date(`${date}T12:00:00`);
    setSelected(date);
    setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
    setData(readData());
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Keep this planning session usable. */ } } }, [data, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readData()); if (event.key === `${STORAGE_KEY}:selected-date` && event.newValue) { setSelected(event.newValue); setMonth(new Date(`${event.newValue}T12:00:00`)); } }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), index - offset + 1));
  }, [month]);
  const selectedEvents = eventsOnDate(data, selected);
  const progress = degreeProgress(data.degreeRequirements ?? []);
  const workload = weeklyWorkload(data.events, selected);
  const addEvent = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parse = (value: string) => { const [hour, minute] = value.split(":").map(Number); return hour * 60 + minute; };
    const item: AcademicEvent = { id: crypto.randomUUID(), title, course, date: selected, startMinute: allDay ? null : parse(start), endMinute: allDay ? null : parse(end), kind };
    const next = recurrence === "none" ? addAcademicEvent(data, item) : expandRecurringClass(data, item, recurrence).reduce(addAcademicEvent, data);
    if (next === data) { setError(recurrence !== "none" && !expandRecurringClass(data, item, recurrence).length ? "No recurring dates fall within the semester." : "Enter a title and a valid time range."); return; }
    setData(next); setTitle(""); setError("");
  };
  const changeMonth = (delta: number) => setMonth(current => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  const selectDay = (date: string) => { setSelected(date); try { localStorage.setItem(`${STORAGE_KEY}:selected-date`, date); } catch { /* Selection remains available for this session. */ } };
  if (!loaded) return <section className="academic-planner" aria-label="Academic Planner" aria-busy="true"><p role="status">Loading academic planner…</p></section>;

  return <section className="academic-planner" aria-label="Academic Planner" aria-busy={!loaded}>
    <header className="academic-planner-header"><div><span><CalendarDays size={18}/> Semester calendar</span><p>Keep classes, assignment deadlines, and study sessions in one academic calendar.</p></div></header>
    <section className="academic-semester" aria-label="Semester dates"><strong>Semester</strong><label>Starts<input aria-label="Semester start" type="date" value={data.semesterStart} onChange={event => setData(current => ({ ...current, semesterStart: event.target.value }))}/></label><label>Ends<input aria-label="Semester end" type="date" value={data.semesterEnd} onChange={event => setData(current => ({ ...current, semesterEnd: event.target.value }))}/></label></section>
    <section className="academic-degree" aria-label="Degree planner"><h2>Degree plan</h2><label>Program name<input aria-label="Degree program" value={data.degreeName ?? ""} onChange={event => setData(current => ({ ...current, degreeName: event.target.value }))} placeholder="B.S. Biology" maxLength={100}/></label><form onSubmit={event => { event.preventDefault(); const form = event.currentTarget; const fields = new FormData(form); const name = String(fields.get("requirement") ?? "").trim(); const credits = Number(fields.get("requiredCredits")); if (!name || !Number.isFinite(credits) || credits <= 0) return; setData(current => ({ ...current, degreeRequirements: [...(current.degreeRequirements ?? []), { id: crypto.randomUUID(), name, requiredCredits: credits, completedCredits: 0 }] })); form.reset(); }}><label>Requirement<input name="requirement" placeholder="Major requirements" required maxLength={80}/></label><label>Credits needed<input name="requiredCredits" type="number" min="1" max="300" step="1" defaultValue="30" required/></label><button>Add requirement</button></form>{(data.degreeRequirements ?? []).map(item => <div className="academic-requirement" key={item.id}><label>{item.name}<span>{item.requiredCredits} credits required</span></label><input aria-label={`${item.name} completed credits`} type="number" min="0" max={item.requiredCredits} value={item.completedCredits} onChange={event => { const amount = event.target.valueAsNumber; if (!Number.isFinite(amount)) return; setData(current => ({ ...current, degreeRequirements: current.degreeRequirements?.map(row => row.id === item.id ? { ...row, completedCredits: Math.min(row.requiredCredits, Math.max(0, Math.round(amount))) } : row) })); }}/><button type="button" aria-label={`Remove ${item.name}`} onClick={() => setData(current => ({ ...current, degreeRequirements: current.degreeRequirements?.filter(row => row.id !== item.id) }))}>Remove</button></div>)}<p>{progress.completed} of {progress.required} credits · {progress.remaining} remaining</p><progress max="100" value={progress.percent} aria-label="Degree credit progress"/></section>
    <section className="academic-workload" aria-label="Study workload"><h2>Scheduled weekly workload</h2><strong>{workload.hours} hours</strong><span>{(workload.classMinutes / 60).toFixed(1)} class · {(workload.studyMinutes / 60).toFixed(1)} study hours</span><p>Timed class and study events in the selected Monday–Sunday week.</p></section>
    <div className="academic-calendar">
      <div className="academic-calendar-toolbar"><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={17}/></button><h2>{month.toLocaleDateString([], { month: "long", year: "numeric" })}</h2><button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={17}/></button><button type="button" className="academic-today" onClick={() => { const now = new Date(); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); selectDay(localDate(now)); }}>Today</button></div>
      <div className="academic-calendar-grid" role="grid" aria-label="Month calendar"><div className="academic-weekdays" role="row">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day => <span role="columnheader" key={day}>{day}</span>)}</div><div className="academic-days">{days.map(day => { const key = localDate(day); const count = eventsOnDate(data, key).length; return <div role="gridcell" key={key}><button type="button" aria-label={`${day.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}${count ? `, ${count} events` : ""}`} aria-pressed={selected === key} className={`${day.getMonth() !== month.getMonth() ? "is-outside" : ""}${selected === key ? " is-selected" : ""}`} onClick={() => selectDay(key)}><span>{day.getDate()}</span>{count > 0 && <i aria-hidden="true">{count > 3 ? "3+" : "•"}</i>}</button></div>; })}</div></div>
    </div>
    <section className="academic-day" aria-label="Selected day events"><div className="academic-day-heading"><h2>{new Date(`${selected}T12:00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</h2><span>{selectedEvents.length} {selectedEvents.length === 1 ? "event" : "events"}</span></div>
      {!loaded ? <p role="status">Loading your calendar…</p> : selectedEvents.length === 0 ? <p className="academic-empty">Nothing scheduled. Add a class, deadline, or study session.</p> : <ul className="academic-event-list">{selectedEvents.map(item => <li key={item.id}><span className={`academic-kind kind-${item.kind}`}>{item.kind}</span><div><strong>{item.title}</strong><span>{[item.course, formatAcademicTime(item.startMinute, item.endMinute)].filter(Boolean).join(" · ")}</span></div><button type="button" aria-label={`Delete ${item.title}`} onClick={() => setData(current => removeAcademicEvent(current,item.id))}><Trash2 size={15}/></button></li>)}</ul>}
    </section>
    <form className="academic-event-form" onSubmit={addEvent}><h3>Add to calendar</h3><label>Title<input aria-label="Event title" value={title} onChange={event => setTitle(event.target.value)} placeholder="Biology lecture or lab report due" required maxLength={100}/></label><label>Course or category<input aria-label="Course or category" value={course} onChange={event => setCourse(event.target.value)} placeholder="Biology 101" maxLength={60}/></label><label>Type<select aria-label="Event type" value={kind} onChange={event => setKind(event.target.value as AcademicEvent["kind"])}><option value="class">Class</option><option value="deadline">Deadline</option><option value="study">Study</option></select></label><label><span>Repeat</span><select aria-label="Event recurrence" value={recurrence} onChange={event => setRecurrence(event.target.value as "none" | "weekly" | "biweekly")}><option value="none">Does not repeat</option><option value="weekly">Weekly (up to 104; 16 without end date)</option><option value="biweekly">Biweekly (up to 104; 16 without end date)</option></select></label><label className="academic-all-day"><input type="checkbox" checked={allDay} onChange={event => setAllDay(event.target.checked)}/> All day</label>{!allDay && <><label>Start<input aria-label="Event start" type="time" value={start} onChange={event => setStart(event.target.value)} required/></label><label>End<input aria-label="Event end" type="time" value={end} onChange={event => setEnd(event.target.value)} required/></label></>}<button type="submit">Add event</button>{error && <p role="alert">{error}</p>}</form>
    <footer>Calendar and semester dates are saved on this device. Use Task Manager for checklists and Timeboxing Planner for detailed daily focus blocks.</footer>
  </section>;
}
