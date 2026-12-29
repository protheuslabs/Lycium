import { describe, expect, it } from "vitest";
import { createEmptyJobCrmWorkspace, JobCrmError, type JobCrmWorkspace } from "./jobApplicationCrmModel";
import { createJobApplicationCrm } from "./jobApplicationCrmService";
import type { JobApplicationCrmRepository, JobCrmStoredAttachment } from "./jobApplicationCrmRepository";

class MemoryJobCrmRepository implements JobApplicationCrmRepository {
  workspace = createEmptyJobCrmWorkspace("2026-01-01T00:00:00.000Z");
  files = new Map<string, JobCrmStoredAttachment>();
  async loadWorkspace() { return this.workspace; }
  async transactWorkspace<T>(update: (workspace: JobCrmWorkspace) => { workspace: JobCrmWorkspace; value: T }): Promise<T> { const result = update(this.workspace); this.workspace = result.workspace; return result.value; }
  async putAttachment(file: JobCrmStoredAttachment) { this.files.set(file.id, file); }
  async getAttachment(id: string) { return this.files.get(id) ?? null; }
  async listAttachments() { return [...this.files.values()]; }
  async deleteAttachment(id: string) { this.files.delete(id); }
  async replaceAll(workspace: JobCrmWorkspace, files: JobCrmStoredAttachment[]) { this.workspace = workspace; this.files = new Map(files.map(file => [file.id, file])); }
}

describe("Job CRM operation service", () => {
  function setup() {
    const repository = new MemoryJobCrmRepository(); let sequence = 0, stamp = "2026-02-01T10:00:00.000Z";
    const api = createJobApplicationCrm(repository, { id: () => `id-${++sequence}`, now: () => stamp });
    return { api, repository, setTime: (value: string) => { stamp = value; } };
  }

  it("creates related records, detects duplicates and supports idempotency receipts", async () => {
    const { api } = setup();
    const first = await api.create_application({ companyName: "Northstar", position: "Analyst", postingUrl: "https://jobs.example/1" }, { idempotencyKey: "create-1" });
    const replay = await api.create_application({ companyName: "Ignored", position: "Different" }, { idempotencyKey: "create-1" });
    expect(replay.id).toBe(first.id);
    expect((await api.list_companies())).toHaveLength(1);
    await expect(api.create_application({ companyName: "northstar", position: "Analyst", postingUrl: "https://jobs.example/1" })).rejects.toMatchObject({ code: "DUPLICATE", details: { applicationId: first.id } });
    const second = await api.create_application({ companyName: "Northstar", position: "Research Associate", location: "Remote" });
    expect(second.companyId).toBe(first.companyId);
    expect((await api.get_company(first.companyId)).applications).toHaveLength(2);
    expect(await api.search_applications("research")).toHaveLength(1);
  });

  it("updates stages, history, company/contact relationships, and activity provenance", async () => {
    const { api, setTime } = setup();
    const application = await api.create_application({ companyName: "Northstar", position: "Analyst" });
    const company = (await api.list_companies())[0];
    const contact = await api.create_contact({ companyId: company.id, name: "Morgan Recruiter", position: "Recruiter", email: "morgan@example.com", phone: "", linkedInUrl: "", relationship: "recruiter", notes: "Met at a conference" });
    await api.associate_contact(application.id, contact.id);
    setTime("2026-02-03T10:00:00.000Z");
    const moved = await api.change_application_stage(application.id, "applied");
    expect(moved.appliedAt).toBe("2026-02-03"); expect(moved.contactIds).toContain(contact.id); expect(moved.stageHistory).toHaveLength(2);
    setTime("2026-02-04T10:00:00.000Z");
    await api.log_activity({ type: "email-received", title: "Recruiter replied", description: "Screen scheduled", occurredAt: "2026-02-04T09:00:00.000Z", applicationId: application.id, contactId: contact.id });
    expect((await api.list_contacts())[0].lastContactAt).toBe("2026-02-04T09:00:00.000Z");
    const history = await api.list_activities();
    expect(history.map(item => item.type)).toContain("stage-transition");
    expect((await api.get_pipeline_statistics()).responded).toBe(1);
  });

  it("records stage history when a stage is changed through the editable application record", async () => {
    const { api, setTime } = setup();
    const app = await api.create_application({ companyName: "Northstar", position: "Analyst" });
    setTime("2026-02-02T10:00:00.000Z");
    const updated = await api.update_application(app.id, { stageId: "applied" });
    expect(updated.appliedAt).toBe("2026-02-02");
    expect(updated.stageHistory.map(entry => entry.stageId)).toEqual(["interested", "applied"]);
    expect((await api.list_activities()).some(item => item.type === "stage-transition" && item.applicationId === app.id)).toBe(true);
  });

  it("schedules, completes, and safely replays follow-up completion", async () => {
    const { api, setTime } = setup();
    const app = await api.create_application({ companyName: "Northstar", position: "Analyst" });
    const scheduled = await api.schedule_followup({ title: "Email recruiter", dueAt: "2026-02-08T14:00:00.000Z", applicationId: app.id });
    expect((await api.list_upcoming_followups(new Date("2026-02-08T12:00:00.000Z"))).map(item => item.id)).toContain(scheduled.id);
    setTime("2026-02-08T15:00:00.000Z");
    await api.complete_followup(scheduled.id);
    const completed = await api.complete_followup(scheduled.id);
    expect(completed.completedAt).toBe("2026-02-08T15:00:00.000Z");
    expect(await api.list_upcoming_followups()).toEqual([]);
    expect((await api.get_application(app.id)).followUpAt).toBeUndefined();
  });

  it("archives and restores applications without erasing prior history", async () => {
    const { api } = setup();
    const app = await api.create_application({ companyName: "Northstar", position: "Analyst" });
    await api.change_application_stage(app.id, "interviewing");
    const archived = await api.archive_application(app.id);
    expect(archived.stageId).toBe("archived");
    expect(await api.list_applications()).toHaveLength(0);
    const restored = await api.restore_application(app.id);
    expect(restored.stageId).toBe("interviewing");
    expect(restored.stageHistory.map(item => item.stageId)).toEqual(["interested", "interviewing", "archived", "interviewing"]);
  });

  it("keeps two linked reminders intact on routine edits and changing one leaves the other untouched", async () => {
    const { api } = setup();
    const app = await api.create_application({ companyName: "Example", position: "Analyst", stageId: "applied" });
    const contact = await api.create_contact({ name: "Example Recruiter", companyId: app.companyId, relationship: "recruiter", email: "", notes: "", position: "", phone: "", linkedInUrl: "" });
    const first = await api.schedule_followup({ title: "First check-in", dueAt: "2026-02-04T15:00:00.000Z", applicationId: app.id });
    const second = await api.schedule_followup({ title: "Second check-in", description: "Ask about the timeline.", dueAt: "2026-02-05T15:00:00.000Z", applicationId: app.id, contactId: contact.id });
    const reminders = async () => (await api.list_activities()).filter(x => x.type === "follow-up");
    await api.update_application(app.id, { notes: "Saved note", contactIds: [contact.id], followUpAt: second.dueAt });
    expect(await reminders()).toEqual(expect.arrayContaining([first, second]));
    expect(await reminders()).toHaveLength(2);
    const nextDate = "2026-02-06T15:00:00.000Z";
    await api.update_application(app.id, { followUpAt: nextDate });
    expect(await reminders()).toEqual(expect.arrayContaining([first, { ...second, dueAt: nextDate }]));
    expect(await reminders()).toHaveLength(2);
    await api.update_application(app.id, { followUpAt: undefined });
    expect(await reminders()).toEqual([first]);
    expect((await api.get_application(app.id)).stageId).toBe("applied");
  });

  it("does not pick between reminders with the same due date", async () => {
    const { api } = setup();
    const app = await api.create_application({ companyName: "Example", position: "Analyst" });
    const dueAt = "2026-02-04T15:00:00.000Z";
    for (const title of ["First", "Second"]) await api.schedule_followup({ title, dueAt, applicationId: app.id });
    await expect(api.update_application(app.id, { followUpAt: undefined })).rejects.toThrow("Several reminders share this date");
    expect((await api.list_activities()).filter(x => x.type === "follow-up")).toHaveLength(2);
    expect((await api.get_application(app.id)).followUpAt).toBe(dueAt);
  });

  it("imports and exports quoted CSV and skips duplicate applications on repeat import", async () => {
    const { api } = setup();
    const csv = 'Company,Position,Status,Location,Notes\r\n"North, Star","Senior, Engineer",Applied,Remote,"Talked to recruiter, waiting"';
    const first = await api.import_applications_csv(csv);
    expect(first).toMatchObject({ imported: 1, skipped: 0 });
    const second = await api.import_applications_csv(csv);
    expect(second).toMatchObject({ imported: 0, skipped: 1 });
    const exported = await api.export_applications_csv();
    expect(exported).toContain('"North, Star"'); expect(exported).toContain('"Senior, Engineer"');
  });

  it("imports valid jobs around invalid fields but rejects malformed CSV before any writes", async () => {
    const { api } = setup();
    const csv = [
      "company,position,priority,workArrangement,compensationMin",
      "Example A,SDR,high,remote,50000",
      "Example B,BDR,asap,remote,50000",
      "Example C,BDR,normal,moon,50000",
      "Example D,BDR,normal,hybrid,no salary",
      "Example E,Intern,normal,onsite,0",
    ].join("\n");
    expect(await api.import_applications_csv(csv)).toEqual({
      imported: 2, skipped: 3, errors: [
        "Row 3: Unsupported priority “asap”.",
        "Row 4: Unsupported work arrangement “moon”.",
        "Row 5: Invalid minimum compensation: “no salary”.",
      ],
    });
    await expect(api.import_applications_csv('company,position\nExample F,Analyst\n"unfinished')).rejects.toThrow(/unclosed quoted field/);
    expect((await api.list_applications()).map(app => app.position).sort()).toEqual(["Intern", "SDR"]);
  });

  it("round-trips application fields and follow-up dates through CSV", async () => {
    const source = setup();
    await source.api.create_application({
      companyName: "Northstar", position: "Analyst", stageId: "applied", appliedAt: "2026-01-03",
      location: "Remote", workArrangement: "remote", employmentType: "Full-time", compensationMin: 85000,
      compensationMax: 105000, compensationCurrency: "USD", applicationSource: "Referral", priority: "high",
      nextAction: "Email recruiter", followUpAt: "2026-01-10", notes: "Strong fit", rejectionReason: "", withdrawalReason: "",
    });
    const target = setup();
    const result = await target.api.import_applications_csv(await source.api.export_applications_csv());
    expect(result).toMatchObject({ imported: 1, skipped: 0 });
    const restored = (await target.api.list_applications())[0];
    expect(restored).toMatchObject({
      stageId: "applied", appliedAt: "2026-01-03", location: "Remote", workArrangement: "remote", employmentType: "Full-time",
      compensationMin: 85000, compensationMax: 105000, compensationCurrency: "USD", applicationSource: "Referral", priority: "high",
      nextAction: "Email recruiter", followUpAt: "2026-01-10", notes: "Strong fit",
    });
    expect((await target.api.list_upcoming_followups()).some(item => item.applicationId === restored.id && item.dueAt === "2026-01-10")).toBe(true);
  });

  it("backs up and restores local attachment bytes with the CRM records", async () => {
    const source = setup();
    const app = await source.api.create_application({ companyName: "Northstar", position: "Analyst" });
    const file = Object.assign(new Blob(["private resume bytes"], { type: "application/pdf" }), { name: "resume.pdf" }) as File;
    const document = await source.api.attach_document({ name: file.name, applicationIds: [app.id], file });
    await source.api.add_note({ body: "Bring portfolio examples", applicationId: app.id });
    const backup = await source.api.export_json_backup();
    expect(backup.attachments[0].base64.length).toBeGreaterThan(0);
    const target = setup();
    const counts = await target.api.restore_json_backup(JSON.stringify(backup));
    expect(counts).toEqual({ applications: 1, companies: 1, contacts: 0, documents: 1 });
    expect(await (await target.api.get_document_blob(document.id))?.text()).toBe("private resume bytes");
    expect((await target.api.load_workspace()).notes[0].body).toBe("Bring portfolio examples");
  });

  it("preserves the résumé label, original filename, and application link through backup", async () => {
    const { api } = setup();
    const app = await api.create_application({ companyName: "Example", position: "Engineer" });
    const file = new File(["Synthetic résumé"], "engineering.txt", { type: "text/plain" });
    const first = await api.attach_document({ name: "Engineering version", kind: "resume", file, applicationIds: [app.id] });
    await api.attach_document({ name: "Portfolio", referenceUrl: "https://example.com" });
    const target = setup();
    await target.api.restore_json_backup(await api.export_json_backup());
    const documents = (await target.api.load_workspace()).documents;
    expect(documents.find(item => item.id === first.id)).toMatchObject({
      kind: "resume", originalFilename: "engineering.txt", applicationIds: [app.id], storage: "local",
    });
    expect(documents.find(item => item.name === "Portfolio")?.kind).toBeUndefined();
    expect(await (await target.api.get_document_blob(first.id))?.text()).toBe("Synthetic résumé");
    await expect(api.attach_document({ name: "Not local", kind: "resume", referenceUrl: "https://example.com" })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(api.attach_document({ name: "Empty", kind: "resume", file: new File([], "empty.txt") })).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("returns structured validation errors and refuses incomplete backups", async () => {
    const { api } = setup();
    await expect(api.create_application({ companyName: " ", position: " " })).rejects.toBeInstanceOf(JobCrmError);
    await expect(api.restore_json_backup({ format: "not-a-crm" })).rejects.toMatchObject({ code: "IMPORT" });
  });
});
