import { describe, expect, it } from "vitest";
import {
  createEmptyJobCrmWorkspace, createJobCrmApplication, getJobCrmStatistics,
  JobCrmError, migrateLegacyJobTracker, moveJobCrmApplication, parseJobCrmWorkspace, searchJobCrmApplications,
  validateJobCrmWorkspace, type JobCrmWorkspace,
} from "./jobApplicationCrmModel";

const t0 = "2026-01-01T10:00:00.000Z";

describe("Job CRM workspace model", () => {
  it("starts with the requested stages and a versioned empty workspace", () => {
    const workspace = createEmptyJobCrmWorkspace(t0);
    expect(workspace.schemaVersion).toBe(2);
    expect(workspace.stages.map(stage => stage.name)).toEqual([
      "Interested", "Researching", "Preparing application", "Applied", "Recruiter screening", "Interviewing",
      "Final interview", "Offer received", "Accepted", "Rejected", "Withdrawn", "Archived",
    ]);
    expect(workspace.applications).toEqual([]);
  });

  it("migrates legacy localStorage records without losing identifiers or follow-ups", () => {
    const result = migrateLegacyJobTracker([
      { id: "job-1", company: "Northstar", role: "Analyst", stage: "Interview", followUp: "2026-01-08" },
      { id: "job-2", company: " northstar ", role: "Researcher", stage: "Offer", followUp: "" },
      { id: "job-3", company: "Contoso", role: "Designer", stage: "Rejected" },
    ], t0);
    expect(result.applications.map(app => [app.id, app.stageId])).toEqual([["job-1", "interviewing"], ["job-2", "offer-received"], ["job-3", "rejected"]]);
    expect(result.companies).toHaveLength(2);
    expect(result.activities).toMatchObject([{ type: "follow-up", applicationId: "job-1", dueAt: "2026-01-08" }]);
    expect(validateJobCrmWorkspace(result)).toBeUndefined();
  });

  it("creates companies and applications with stable relations and rejects duplicates", () => {
    let workspace = createEmptyJobCrmWorkspace(t0);
    const created = createJobCrmApplication(workspace, { companyName: "Northstar Labs", position: "Data Analyst", postingUrl: "https://jobs.example/role/1" }, "a-1", t0);
    workspace = created.workspace;
    expect(created.value.stageId).toBe("interested");
    expect(workspace.companies[0].name).toBe("Northstar Labs");
    expect(() => createJobCrmApplication(workspace, { companyName: " northstar labs ", position: "Data Analyst", postingUrl: "https://jobs.example/role/1" }, "a-2", t0)).toThrowError(JobCrmError);
    try { createJobCrmApplication(workspace, { companyName: "Northstar Labs", position: "Data Analyst", postingUrl: "https://jobs.example/role/1" }, "a-2", t0); } catch (error) {
      expect((error as JobCrmError).code).toBe("DUPLICATE"); expect((error as JobCrmError).details.applicationId).toBe("a-1");
    }
  });

  it("records stage transitions and avoids duplicate events for an idempotent move", () => {
    const first = createJobCrmApplication(createEmptyJobCrmWorkspace(t0), { companyName: "Northstar", position: "Analyst" }, "app-1", t0);
    const moved = moveJobCrmApplication(first.workspace, "app-1", "applied", "2026-01-03T10:00:00.000Z");
    expect(moved.value.appliedAt).toBe("2026-01-03");
    expect(moved.value.stageHistory).toHaveLength(2);
    expect(moved.value.stageHistory[0].exitedAt).toBe("2026-01-03T10:00:00.000Z");
    expect(moved.workspace.activities[0].type).toBe("stage-transition");
    const repeated = moveJobCrmApplication(moved.workspace, "app-1", "applied", "2026-01-03T10:00:00.000Z");
    expect(repeated.workspace).toBe(moved.workspace);
    expect(repeated.workspace.activities).toHaveLength(1);
  });

  it("dates a newly submitted application even when the user leaves the date blank", () => {
    const result = createJobCrmApplication(createEmptyJobCrmWorkspace(t0), { companyName: "Northstar", position: "Analyst", stageId: "applied" }, "app-1", t0);
    expect(result.value.appliedAt).toBe(t0);
  });

  it("counts real outcomes against dated applications and preserves pending records", () => {
    const base = createEmptyJobCrmWorkspace(t0);
    const make = (id: string, position: string, stageId: string, appliedAt?: string): JobCrmWorkspace["applications"][number] => ({
      id, companyId: "co-1", position, postingUrl: "", description: "", location: "", workArrangement: "unspecified", employmentType: "",
      compensationCurrency: "USD", applicationSource: "Referral", ...(appliedAt ? { appliedAt } : {}), stageId, priority: "normal", nextAction: "",
      contactIds: [], notes: "", rejectionReason: "", withdrawalReason: "", stageHistory: [{ stageId, enteredAt: t0, source: "user" }], createdAt: t0, updatedAt: t0, provenance: "user",
    });
    const workspace: JobCrmWorkspace = {
      ...base, companies: [{ id: "co-1", name: "Northstar", website: "", industry: "", location: "", size: "", researchNotes: "", createdAt: t0, updatedAt: t0, provenance: "user" }],
      applications: [make("applied-1", "Engineer", "interviewing", "2026-01-01"), make("pending", "Researcher", "interested"), make("applied-2", "Designer", "applied", "2026-01-03")],
      activities: [{ id: "interview-1", type: "interview", title: "Interview", description: "", occurredAt: "2026-01-04T10:00:00Z", applicationId: "applied-1", createdAt: t0, provenance: "user" }],
    };
    const stats = getJobCrmStatistics(workspace);
    expect(stats.total).toBe(3);
    expect(stats.appliedDenominator).toBe(2);
    expect(stats.responded).toBe(1);
    expect(stats.responseRate).toBe(0.5);
    expect(stats.interviewRate).toBe(0.5);
    expect(stats.offers).toBe(0);
    expect(stats.bySource).toEqual([{ source: "Referral", applications: 2, responses: 1 }]);
    expect(stats.applicationsOverTime).toEqual([{ month: "2026-01", applications: 2 }]);
  });

  it("searches role, organization, notes and description case-insensitively", () => {
    const value = createJobCrmApplication(createEmptyJobCrmWorkspace(t0), { companyName: "Northstar", position: "Systems Analyst", description: "Build data tools", notes: "Met at career fair" }, "a-1", t0).workspace;
    expect(searchJobCrmApplications(value, "CAREER FAIR")).toHaveLength(1);
    expect(searchJobCrmApplications(value, "northstar")).toHaveLength(1);
    expect(searchJobCrmApplications(value, "unrelated")).toHaveLength(0);
  });

  it("rejects backups with broken references or unsupported schema versions", () => {
    const value = createEmptyJobCrmWorkspace(t0);
    expect(() => parseJobCrmWorkspace({ ...value, schemaVersion: 99 })).toThrow(/Unsupported Job CRM schema/);
    const broken = { ...value, applications: [{ id: "a", companyId: "missing", position: "Role", stageId: "interested", contactIds: [] }] } as unknown as JobCrmWorkspace;
    expect(() => validateJobCrmWorkspace(broken)).toThrow(/missing company/);
  });
});
