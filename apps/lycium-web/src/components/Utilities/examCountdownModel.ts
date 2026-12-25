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

/** Keep the existing identity and creation timestamp when a date changes. */
export function updateExamCountdown(data: ExamCountdownData, id: string, title: string, startsAt: string): ExamCountdownData {
  if (!title.trim() || !Number.isFinite(Date.parse(startsAt)) || !data.exams.some(exam => exam.id === id)) return data;
  return { exams: data.exams.map(exam => exam.id === id ? { ...exam, title: title.trim(), startsAt } : exam).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)) };
}

export function upcomingExamCountdowns(exams: ExamCountdown[], now: number, limit = 5) {
  return exams.filter(exam => Date.parse(exam.startsAt) > now).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)).slice(0, limit);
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

/** Format the local wall-clock minute expected by a datetime-local input. */
export function localExamInputValue(now: number) {
  const date = new Date(now);
  return new Date(now - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
