import { expect, it } from "vitest";
import { createEmptyJobCrmWorkspace, createJobCrmApplication, type JobCrmApplicationDraft } from "./jobApplicationCrmModel";
import { getJobCrmNextActions } from "./jobCrmNextActions";

it("prioritizes near deadlines and excludes closed or expired unsubmitted jobs", () => {
  const now = new Date(2026, 11, 18, 23, 30);
  let workspace = createEmptyJobCrmWorkspace(now.toISOString());
  const add = (position: string, patch: Partial<JobCrmApplicationDraft>) => {
    workspace = createJobCrmApplication(workspace, { companyName: "Example", position, ...patch }, position, now.toISOString()).workspace;
  };
  add("Late", { closingAt: "2026-12-17", nextAction: "Apply", priority: "urgent" });
  add("Urgent", { nextAction: "Review", priority: "urgent" });
  add("Today", { closingAt: "2026-12-18" });
  add("Tomorrow", { closingAt: "2026-12-19", nextAction: "Apply" });
  add("Far", { closingAt: "2027-01-01" });
  add("Rejected", { stageId: "rejected", nextAction: "Follow up" });
  add("Already applied", { stageId: "applied", appliedAt: "2026-12-15", closingAt: "2026-12-17", nextAction: "Check status" });
  const result = getJobCrmNextActions(workspace, now);
  expect(result.map(item => [item.app.position, item.dueToday])).toEqual([
    ["Today", true], ["Tomorrow", false], ["Urgent", false], ["Already applied", false],
  ]);
  expect(result.at(-1)?.deadline).toBeUndefined();
});
