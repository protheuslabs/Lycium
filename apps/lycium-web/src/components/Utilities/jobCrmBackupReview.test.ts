import { describe, expect, it } from "vitest";
import { createEmptyJobCrmWorkspace, createJobCrmApplication, moveJobCrmApplication } from "./jobApplicationCrmModel";
import { compareJobCrmBackups, readJobCrmBackupReview } from "./jobCrmBackupReview";
const now = "2026-01-01T00:00:00Z";
const add = (workspace: ReturnType<typeof createEmptyJobCrmWorkspace>, id: string, role: string) => createJobCrmApplication(workspace, { companyName: "Example Inc", position: role }, id, now).workspace;
const snapshot = (workspace: unknown) => JSON.stringify({ format: "lycium-job-application-crm", exportedAt: now, workspace });
describe("backup comparison", () => {
  it("detects differences by exact ID, preserving different requisitions and both inputs", () => {
    const shared = add(createEmptyJobCrmWorkspace(now), "shared", "Representative");
    const local = add(shared, "local", "Analyst");
    const backup = add(moveJobCrmApplication(shared, "shared", "applied", now).workspace, "backup", "Analyst");
    const original = JSON.stringify(local);
    const review = readJobCrmBackupReview(snapshot(backup));
    const result = compareJobCrmBackups(local, review.workspace);
    expect(result.rows.find(row=>row.collection==="applications")).toEqual({ collection: "applications", localCount: 2, backupCount: 2, localOnly: 1, backupOnly: 1, changed: 1 });
    expect(result.applicationChanges.find(row=>row.id==="shared")).toMatchObject({ local: "Example Inc · Representative · Interested", backup: "Example Inc · Representative · Applied" });
    expect(JSON.stringify(local)).toBe(original);
  });
  it("does not classify property ordering as an edit", () => {
    const local = add(createEmptyJobCrmWorkspace(now), "app", "Analyst");
    const backup = {...local, applications: local.applications.map(app=>Object.fromEntries(Object.entries(app).reverse()) as typeof app)};
    expect(compareJobCrmBackups(local, backup).applicationChanges).toEqual([]);
  });
  it("rejects wrong, incomplete, and unsupported snapshots instead of presenting empty records", () => {
    expect(()=>readJobCrmBackupReview('{}')).toThrow("not a Lycium");
    expect(()=>readJobCrmBackupReview(snapshot({schemaVersion:2}))).toThrow("missing one or more");
    expect(()=>readJobCrmBackupReview(snapshot({schemaVersion:2, apps:[]}))).toThrow("missing one or more");
    expect(()=>readJobCrmBackupReview(snapshot({...createEmptyJobCrmWorkspace(now), schemaVersion:999}))).toThrow("Unsupported");
  });
});
