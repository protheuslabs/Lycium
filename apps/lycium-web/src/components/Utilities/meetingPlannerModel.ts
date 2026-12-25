export function agendaClock(minutes: number): string {
  const day = Math.floor(minutes / 1440);
  const minuteOfDay = minutes % 1440;
  const hour = Math.floor(minuteOfDay / 60).toString().padStart(2, "0");
  const minute = (minuteOfDay % 60).toString().padStart(2, "0");
  return `${hour}:${minute}${day ? ` (+${day}d)` : ""}`;
}

export function agendaSchedule(start: string, durations: readonly number[]): string[] {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)) return [];
  const [hour, minute] = start.split(":").map(Number);
  let elapsed = hour! * 60 + minute!;
  return durations.map(duration => {
    const beginning = elapsed;
    elapsed += duration;
    return `${agendaClock(beginning)} – ${agendaClock(elapsed)}`;
  });
}

export type MeetingAction = { id: string; task: string; owner: string; due: string; done: boolean };
export function actionMarkdown(actions: readonly MeetingAction[]): string {
  return actions.map(({ task, owner, due, done }) => `- [${done ? "x" : " "}] ${task}${owner ? ` — Owner: ${owner}` : ""}${due ? ` · Due: ${due}` : ""}`).join("\n");
}
