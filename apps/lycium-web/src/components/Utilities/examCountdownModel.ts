export type ExamCountdown = {
  id: string;
  title: string;
  startsAt: string;
  createdAt: number;
};

export type ExamCountdownData = { exams: ExamCountdown[] };

export const DEFAULT_EXAM_COUNTDOWNS: ExamCountdownData = { exams: [] };

export function createExamCountdown(data: ExamCountdownData, exam: ExamCountdown): ExamCountdownData {
  if (!exam.title.trim() || !Number.isFinite(Date.parse(exam.startsAt))) return data;
  return { exams: [...data.exams, { ...exam, title: exam.title.trim() }].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)) };
}

export function removeExamCountdown(data: ExamCountdownData, id: string): ExamCountdownData {
  return { exams: data.exams.filter(exam => exam.id !== id) };
}

export function getExamCountdownParts(startsAt: string, now: number) {
  const target = Date.parse(startsAt);
  if (!Number.isFinite(target)) return { valid: false, past: false, days: 0, hours: 0, minutes: 0 };
  const remaining = target - now;
  const minutesTotal = Math.floor(Math.max(0, remaining) / 60_000);
  return { valid: true, past: remaining <= 0, days: Math.floor(minutesTotal / 1440), hours: Math.floor(minutesTotal % 1440 / 60), minutes: minutesTotal % 60 };
}

export type ExamUrgency = "soon" | "this-week" | "later" | "past";

export function getExamUrgency(startsAt: string, now: number): ExamUrgency {
  const target = Date.parse(startsAt);
  if (!Number.isFinite(target) || target <= now) return "past";
  const remainingMs = target - now;
  if (remainingMs <= 24 * 60 * 60 * 1000) return "soon";
  if (remainingMs <= 7 * 24 * 60 * 60 * 1000) return "this-week";
  return "later";
}

/** A date-only duration is unknown, so export an event at the recorded instant. */
export function buildExamCalendarEvent(exam: ExamCountdown, stamp: number): string {
  const start = new Date(exam.startsAt), created = new Date(stamp);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(created.getTime())) throw new Error("Invalid calendar date.");
  const utc = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lycium//Exam Countdown//EN", "BEGIN:VEVENT",
    `UID:${encodeURIComponent(exam.id)}@lycium`, `DTSTAMP:${utc(created)}`, `DTSTART:${utc(start)}`,
    `SUMMARY:${escape(exam.title)}`, "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
