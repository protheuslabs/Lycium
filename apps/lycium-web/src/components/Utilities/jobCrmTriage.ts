import type { JobCrmApplication, JobCrmPriority } from "./jobApplicationCrmModel";

export type JobCrmSortDirection = "asc" | "desc";
type TriageFields = Pick<JobCrmApplication, "priority" | "followUpAt">;
const priorityRank: Record<JobCrmPriority, number> = { low: 0, normal: 1, high: 2, urgent: 3 };

export function compareJobCrmTriage(
  a: TriageFields,
  b: TriageFields,
  key: keyof TriageFields,
  direction: JobCrmSortDirection,
): number {
  const order = direction === "asc" ? 1 : -1;
  if (key === "priority") return order * (priorityRank[a.priority] - priorityRank[b.priority]);

  const left = Date.parse(a.followUpAt ?? "");
  const right = Date.parse(b.followUpAt ?? "");
  // An undated application should not hide a scheduled follow-up in either direction.
  if (Number.isNaN(left)) return Number.isNaN(right) ? 0 : 1;
  if (Number.isNaN(right)) return -1;
  return order * (left - right);
}
