export type AcademicEvent = { id: string; title: string; course: string; date: string; startMinute: number | null; endMinute: number | null; kind: "class" | "deadline" | "study" };
export type AcademicPlannerData = { semesterStart: string; semesterEnd: string; events: AcademicEvent[] };
export const DEFAULT_ACADEMIC_PLANNER: AcademicPlannerData = { semesterStart: "", semesterEnd: "", events: [] };

export function isDateKey(value: string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const date = new Date(`${value}T00:00:00`); return !Number.isNaN(date.getTime()) && `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}` === value; }
export function addAcademicEvent(data: AcademicPlannerData, event: AcademicEvent): AcademicPlannerData {
  if (!event.title.trim() || !isDateKey(event.date) || (event.startMinute !== null && (event.startMinute < 0 || event.startMinute >= 1440)) || (event.endMinute !== null && (event.endMinute <= (event.startMinute ?? -1) || event.endMinute > 1440))) return data;
  return { ...data, events: [...data.events, { ...event, title: event.title.trim(), course: event.course.trim() }].sort((a,b) => a.date.localeCompare(b.date) || (a.startMinute ?? 1440) - (b.startMinute ?? 1440)) };
}
export function removeAcademicEvent(data: AcademicPlannerData, id: string): AcademicPlannerData { return { ...data, events: data.events.filter(event => event.id !== id) }; }
export function eventsOnDate(data: AcademicPlannerData, date: string) { return data.events.filter(event => event.date === date); }
export function eventsInRange(data: AcademicPlannerData, start: string, end: string) { return data.events.filter(event => event.date >= start && event.date <= end); }
export function updateSemester(data: AcademicPlannerData, start: string, end: string): AcademicPlannerData { return isDateKey(start) && isDateKey(end) && end >= start ? { ...data, semesterStart: start, semesterEnd: end } : data; }
export function formatAcademicTime(minute: number | null, endMinute: number | null) {
  if (minute === null) return "All day";
  const format = (value: number) => `${value % 1440 / 60 % 12 || 12}:${String(value % 60).padStart(2,"0")} ${value % 1440 < 720 ? "AM" : "PM"}`;
  return endMinute === null ? format(minute) : `${format(minute)}–${format(endMinute)}`;
}
