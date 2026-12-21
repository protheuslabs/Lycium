import type { JobCrmWorkspace } from "./jobApplicationCrmModel";

const priority = { urgent: 0, high: 1, normal: 2, low: 3 };
const preApplication = new Set(["interested", "researching", "preparing"]);
const localDay = (day: Date) => [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part, i) => String(part).padStart(i ? 2 : 4, "0")).join("-");
const deadlineDay = (value: string | undefined) => {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const day = new Date(value);
  return Number.isNaN(day.getTime()) ? undefined : localDay(day);
};

export function getJobCrmNextActions(workspace: JobCrmWorkspace, now: Date) {
  const today = localDay(now);
  const week = new Date(now);
  week.setDate(week.getDate() + 7);
  const cutoff = localDay(week);
  const openStages = new Set(workspace.stages.filter(stage => stage.kind === "open").map(stage => stage.id));
  return workspace.applications.flatMap(app => {
    if (!openStages.has(app.stageId)) return [];
    const unsubmitted = !app.appliedAt && preApplication.has(app.stageId);
    const deadline = unsubmitted ? deadlineDay(app.closingAt) : undefined;
    if (deadline && deadline < today) return [];
    const dueSoon = Boolean(deadline && deadline <= cutoff);
    return app.nextAction.trim() || dueSoon ? [{ app, deadline, dueSoon, dueToday: deadline === today }] : [];
  }).sort((a, b) =>
    Number(b.dueSoon) - Number(a.dueSoon) ||
    (a.dueSoon && b.dueSoon ? a.deadline!.localeCompare(b.deadline!) : 0) ||
    priority[a.app.priority] - priority[b.app.priority] ||
    b.app.updatedAt.localeCompare(a.app.updatedAt) ||
    a.app.id.localeCompare(b.app.id));
}
