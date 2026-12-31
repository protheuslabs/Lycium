import type { MeetingAction } from "./meetingPlannerModel";

export function checklistCsv(rows: readonly (readonly string[])[]): string {
  return rows.map(row => row.map(cell => {
    // Protect spreadsheet consumers from interpreting user-entered text as formulas.
    const safe = /^\s*[=+\-@]/.test(cell) ? "'" + cell : cell;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(",")).join("\r\n");
}

export function downloadChecklistCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function findMeetingActions(actions: readonly MeetingAction[], status: "all" | "open" | "done", query: string): MeetingAction[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return actions.filter(action => {
    const text = (action.task + " " + action.owner).toLowerCase();
    return (status === "all" || action.done === (status === "done")) && terms.every(term => text.includes(term));
  });
}

export function usageByDay(logs: readonly { date: string; minutes: number }[]) {
  const totals = new Map<string, number>();
  for (const log of logs) totals.set(log.date, (totals.get(log.date) ?? 0) + log.minutes);
  return [...totals].sort(([a], [b]) => b.localeCompare(a)).map(([date, minutes]) => ({ date, minutes }));
}
