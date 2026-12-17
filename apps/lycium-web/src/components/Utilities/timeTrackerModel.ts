export type TimeEntry = { id: string; activity: string; project: string; seconds: number; endedAt: string };

export function editTimeEntry(entries: TimeEntry[], id: string, fields: Pick<TimeEntry, "activity" | "project" | "seconds">): TimeEntry[] {
  const activity = fields.activity.trim(), project = fields.project.trim();
  if (!activity || !project || activity.length > 100 || project.length > 100 ||
      !Number.isSafeInteger(fields.seconds) || fields.seconds <= 0 || fields.seconds > 31_536_000) return entries;
  return entries.map(entry => entry.id === id ? { ...entry, activity, project, seconds: fields.seconds } : entry);
}

export function secondsOnLocalDay(entry: TimeEntry, day: Date): number {
  const end = Date.parse(entry.endedAt);
  if (!Number.isFinite(end) || !Number.isSafeInteger(entry.seconds) || entry.seconds < 0) return 0;
  const startOfDay = new Date(day); startOfDay.setHours(0, 0, 0, 0);
  const nextDay = new Date(startOfDay); nextDay.setDate(nextDay.getDate() + 1);
  const overlap = Math.min(end, nextDay.getTime()) - Math.max(end - entry.seconds * 1000, startOfDay.getTime());
  return Math.max(0, Math.floor(overlap / 1000));
}
