export type PlannerCalendar = {
  id: string;
  name: string;
  color: string;
  visible: boolean;
};

export type PlannerRecurrence = "none" | "daily" | "weekly" | "monthly";

export type PlannerSourceType =
  | "personal"
  | "course"
  | "assignment"
  | "exam"
  | "reading"
  | "flashcard_review"
  | "tutoring"
  | "meeting"
  | "live_class";

export type PlannerSourceRef = {
  sourceType: PlannerSourceType;
  sourceId: string;
  owner: "user" | "instructor" | "system";
  readOnly?: boolean;
  deepLink?: string;
};

export type PlannerEvent = {
  id: string;
  title: string;
  description?: string;
  dateIso: string; // YYYY-MM-DD
  startHour: number; // e.g. 9.5 for 9:30 AM
  durationHours: number;
  calendarId: string;
  location?: string;
  allDay?: boolean;
  recurrence?: PlannerRecurrence;
  taskId?: string;
  source?: PlannerSourceRef;
};

export type PlannerTask = {
  id: string;
  title: string;
  durationMin: number;
  deadlineIso?: string;
  completed: boolean;
  calendarId: string;
  source?: PlannerSourceRef;
};

export type PlannerView = "day" | "week" | "month" | "agenda";

export const DEFAULT_CALENDARS: PlannerCalendar[] = [
  { id: "classes", name: "Classes", color: "#3b82f6", visible: true },
  { id: "assignments", name: "Assignments", color: "#d97706", visible: true },
  { id: "work", name: "Work", color: "#8b5cf6", visible: true },
  { id: "personal", name: "Personal", color: "#10b981", visible: true },
  { id: "study", name: "Study", color: "#06b6d4", visible: true },
];

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getWeekDates(anchor: Date): Date[] {
  const d = new Date(anchor);
  const day = d.getDay();
  const diff = (day + 6) % 7; // Monday start
  d.setDate(d.getDate() - diff);
  return Array.from({ length: 7 }, (_, i) => {
    const next = new Date(d);
    next.setDate(d.getDate() + i);
    return next;
  });
}

export function getMonthGridDates(year: number, monthZeroIndexed: number): Array<{ date: Date; iso: string; inMonth: boolean }> {
  const first = new Date(year, monthZeroIndexed, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  return Array.from({ length: totalCells }, (_, i) => {
    const d = new Date(year, monthZeroIndexed, 1 - startOffset + i);
    return { date: d, iso: toIsoDate(d), inMonth: d.getMonth() === monthZeroIndexed };
  });
}

export function formatHourLabel(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function expandEventsForDate(events: PlannerEvent[], dateIso: string): PlannerEvent[] {
  const target = new Date(`${dateIso}T00:00:00`);
  return events.filter((ev) => {
    if (ev.dateIso === dateIso) return true;
    if (!ev.recurrence || ev.recurrence === "none") return false;
    const start = new Date(`${ev.dateIso}T00:00:00`);
    if (target < start) return false;
    if (ev.recurrence === "daily") return true;
    if (ev.recurrence === "weekly") return target.getDay() === start.getDay();
    if (ev.recurrence === "monthly") return target.getDate() === start.getDate();
    return false;
  });
}

export function buildPlannerIcs(events: PlannerEvent[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lycium//Planner Studio//EN"];
  for (const ev of events) {
    const ymd = ev.dateIso.replace(/-/g, "");
    const startH = Math.floor(ev.startHour);
    const startM = Math.round((ev.startHour - startH) * 60);
    const endTotal = ev.startHour + ev.durationHours;
    const endH = Math.floor(endTotal);
    const endM = Math.round((endTotal - endH) * 60);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.id}@lycium.org`);
    lines.push(`SUMMARY:${ev.title}`);
    lines.push(`DTSTART:${ymd}T${String(startH).padStart(2, "0")}${String(startM).padStart(2, "0")}00`);
    lines.push(`DTEND:${ymd}T${String(endH).padStart(2, "0")}${String(endM).padStart(2, "0")}00`);
    if (ev.recurrence && ev.recurrence !== "none") {
      lines.push(`RRULE:FREQ=${ev.recurrence.toUpperCase()}`);
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

/**
 * Idempotently creates or updates a source-managed event (e.g. from Syllabus Extractor,
 * Course enrollment, or Exam Countdown) without duplicating records.
 */
export function upsertSourceManagedEvent(
  events: PlannerEvent[],
  incoming: Omit<PlannerEvent, "id"> & { source: PlannerSourceRef },
): PlannerEvent[] {
  const idx = events.findIndex(
    (ev) => ev.source?.sourceType === incoming.source.sourceType && ev.source?.sourceId === incoming.source.sourceId,
  );
  if (idx >= 0) {
    return events.map((ev, i) => (i === idx ? { ...ev, ...incoming, id: ev.id } : ev));
  }
  return [...events, { ...incoming, id: `ev-${incoming.source.sourceType}-${incoming.source.sourceId}` }];
}

export type PositionedEvent = {
  event: PlannerEvent;
  column: number;
  totalColumns: number;
};

/**
 * Computes side-by-side columns for overlapping events on a single day.
 */
export function computeDayEventLayout(dayEvents: PlannerEvent[]): PositionedEvent[] {
  const sorted = [...dayEvents].sort((a, b) => a.startHour - b.startHour || b.durationHours - a.durationHours);
  const columnsEnd: number[] = [];
  const placed: Array<{ event: PlannerEvent; column: number }> = [];

  for (const ev of sorted) {
    let col = columnsEnd.findIndex((end) => end <= ev.startHour);
    if (col === -1) {
      col = columnsEnd.length;
      columnsEnd.push(ev.startHour + ev.durationHours);
    } else {
      columnsEnd[col] = ev.startHour + ev.durationHours;
    }
    placed.push({ event: ev, column: col });
  }

  const totalColumns = Math.max(1, columnsEnd.length);
  return placed.map((item) => ({ ...item, totalColumns }));
}

export function removeSourceManagedEvents(
  events: PlannerEvent[],
  sourceType: PlannerSourceType,
  sourceId: string,
): PlannerEvent[] {
  return events.filter((ev) => !(ev.source?.sourceType === sourceType && ev.source?.sourceId === sourceId));
}
