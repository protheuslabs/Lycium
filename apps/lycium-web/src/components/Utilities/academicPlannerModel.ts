export type AcademicEvent = { id: string; title: string; course: string; date: string; startMinute: number | null; endMinute: number | null; kind: "class" | "deadline" | "study" };
export type DegreeRequirement = { id: string; name: string; requiredCredits: number; completedCredits: number };
export type AcademicPlannerData = { semesterStart: string; semesterEnd: string; events: AcademicEvent[]; degreeName?: string; degreeRequirements?: DegreeRequirement[] };
export const DEFAULT_ACADEMIC_PLANNER: AcademicPlannerData = { semesterStart: "", semesterEnd: "", events: [], degreeName: "", degreeRequirements: [] };

export function degreeProgress(requirements: DegreeRequirement[]) {
  const required = requirements.reduce((sum, item) => sum + item.requiredCredits, 0);
  const completed = requirements.reduce((sum, item) => sum + Math.min(item.completedCredits, item.requiredCredits), 0);
  return { required, completed, remaining: Math.max(0, required - completed), percent: required ? Math.min(100, Math.round(completed / required * 100)) : 0 };
}

export function weeklyWorkload(events: AcademicEvent[], selectedDate?: string) {
  if (selectedDate && isDateKey(selectedDate)) {
    const start = new Date(`${selectedDate}T12:00:00`); start.setDate(start.getDate() - (start.getDay()+6)%7);
    const end = new Date(start); end.setDate(end.getDate()+6);
    const key = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
    events = eventsInRange({ ...DEFAULT_ACADEMIC_PLANNER, events }, key(start), key(end));
  }
  const minutes = events.reduce((sum, event) => event.startMinute !== null && event.endMinute !== null && (event.kind === "class" || event.kind === "study") ? sum + event.endMinute - event.startMinute : sum, 0);
  return { minutes, hours: Math.round(minutes / 60 * 10) / 10, classMinutes: events.reduce((sum, event) => event.kind === "class" && event.startMinute !== null && event.endMinute !== null ? sum + event.endMinute - event.startMinute : sum, 0), studyMinutes: events.reduce((sum, event) => event.kind === "study" && event.startMinute !== null && event.endMinute !== null ? sum + event.endMinute - event.startMinute : sum, 0) };
}

export function isDateKey(value: string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const date = new Date(`${value}T00:00:00`); return !Number.isNaN(date.getTime()) && `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}` === value; }

export type EventRecurrence = "weekly" | "biweekly";

/** Expand a recurring class event into concrete weekly/biweekly occurrences inside the semester. */
export function expandRecurringClass(data: AcademicPlannerData, template: AcademicEvent, cadence: "weekly" | "biweekly", count = 16): AcademicEvent[] {
  if (!isDateKey(template.date)) return [template];
  const end = data.semesterEnd && isDateKey(data.semesterEnd) ? Date.parse(`${data.semesterEnd}T00:00:00Z`) : NaN;
  const stepDays = cadence === "weekly" ? 7 : 14;
  const base = Date.parse(`${template.date}T00:00:00Z`);
  if (!Number.isFinite(base)) return [template];
  const limit = data.semesterEnd && Number.isFinite(end) ? Math.min(end + 86_400_000, base + 104 * stepDays * 86_400_000) : base + count * stepDays * 86_400_000;
  const events: AcademicEvent[] = [];
  for (let at = base; at < limit; at += stepDays * 86_400_000) {
    const date = new Date(at).toISOString().slice(0, 10);
    if (data.semesterStart && isDateKey(data.semesterStart) && date < data.semesterStart) continue;
    events.push({ ...template, id: `${template.id}-${date}`, date });
  }
  return events;
}

export function addAcademicEvent(data: AcademicPlannerData, event: AcademicEvent): AcademicPlannerData {
  if (!event.title.trim() || !isDateKey(event.date) || (event.startMinute === null) !== (event.endMinute === null) || (event.startMinute !== null && (!Number.isInteger(event.startMinute) || event.startMinute < 0 || event.startMinute >= 1440)) || (event.endMinute !== null && (!Number.isInteger(event.endMinute) || event.endMinute <= (event.startMinute ?? -1) || event.endMinute > 1440))) return data;
  return { ...data, events: [...data.events, { ...event, title: event.title.trim(), course: event.course.trim() }].sort((a,b) => a.date.localeCompare(b.date) || (a.startMinute ?? 1440) - (b.startMinute ?? 1440)) };
}
export function removeAcademicEvent(data: AcademicPlannerData, id: string): AcademicPlannerData { return { ...data, events: data.events.filter(event => event.id !== id) }; }
export function eventsOnDate(data: AcademicPlannerData, date: string) { return data.events.filter(event => event.date === date); }
export function eventsInRange(data: AcademicPlannerData, start: string, end: string) { return data.events.filter(event => event.date >= start && event.date <= end); }
export function updateSemester(data: AcademicPlannerData, start: string, end: string): AcademicPlannerData { return isDateKey(start) && isDateKey(end) && end >= start ? { ...data, semesterStart: start, semesterEnd: end } : data; }
export function formatAcademicTime(minute: number | null, endMinute: number | null) {
  if (minute === null) return "All day";
  const format = (value: number) => `${Math.floor(value % 1440 / 60) % 12 || 12}:${String(value % 60).padStart(2,"0")} ${value % 1440 < 720 ? "AM" : "PM"}`;
  return endMinute === null ? format(minute) : `${format(minute)}–${format(endMinute)}`;
}
