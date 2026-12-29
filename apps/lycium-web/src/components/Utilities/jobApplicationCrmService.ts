import {
  createJobCrmApplication, getJobCrmStatistics, JobCrmError, listUpcomingJobCrmActivities,
  moveJobCrmApplication, parseJobCrmWorkspace, restoreJobCrmApplication, searchJobCrmApplications,
  updateJobCrmApplication, validateJobCrmWorkspace,
  type JobCrmActivity, type JobCrmApplication, type JobCrmApplicationDraft,
  type JobCrmCompany, type JobCrmContact, type JobCrmDocument, type JobCrmNote, type JobCrmProvenance,
  type JobCrmStage, type JobCrmWorkspace,
} from "./jobApplicationCrmModel";
import { browserJobApplicationCrmRepository, type JobApplicationCrmRepository, type JobCrmStoredAttachment } from "./jobApplicationCrmRepository";

export type JobCrmWriteOptions = { idempotencyKey?: string };
export type CreateCompanyInput = Pick<JobCrmCompany, "name"> & Partial<Pick<JobCrmCompany, "website" | "industry" | "location" | "size" | "researchNotes">>;
export type CreateContactInput = Omit<JobCrmContact, "id" | "createdAt" | "updatedAt" | "provenance">;
export type LogActivityInput = Omit<JobCrmActivity, "id" | "createdAt" | "provenance" | "completedAt"> & { completedAt?: string };
export type AddNoteInput = Omit<JobCrmNote, "id" | "createdAt" | "provenance">;
export type JobCrmBackup = { format: "lycium-job-application-crm"; schemaVersion: number; exportedAt: string; workspace: JobCrmWorkspace; attachments: { id: string; name: string; mimeType: string; size: number; createdAt: string; base64: string }[] };

export type JobApplicationCrmApi = {
  list_applications(options?: { includeArchived?: boolean }): Promise<JobCrmApplication[]>;
  get_application(id: string): Promise<JobCrmApplication>;
  search_applications(query: string): Promise<JobCrmApplication[]>;
  list_companies(): Promise<JobCrmCompany[]>;
  get_company(id: string): Promise<(JobCrmCompany & { applications: JobCrmApplication[]; contacts: JobCrmContact[] })>;
  list_contacts(): Promise<JobCrmContact[]>;
  list_activities(): Promise<JobCrmActivity[]>;
  list_upcoming_followups(now?: Date): Promise<JobCrmActivity[]>;
  get_pipeline_statistics(now?: Date): Promise<ReturnType<typeof getJobCrmStatistics>>;
  create_application(input: JobCrmApplicationDraft, options?: JobCrmWriteOptions): Promise<JobCrmApplication>;
  update_application(id: string, patch: Partial<JobCrmApplication>, options?: JobCrmWriteOptions): Promise<JobCrmApplication>;
  change_application_stage(id: string, stageId: string, options?: JobCrmWriteOptions): Promise<JobCrmApplication>;
  duplicate_application(id: string, options?: JobCrmWriteOptions): Promise<JobCrmApplication>;
  archive_application(id: string, options?: JobCrmWriteOptions): Promise<JobCrmApplication>;
  restore_application(id: string, options?: JobCrmWriteOptions): Promise<JobCrmApplication>;
  create_company(input: CreateCompanyInput, options?: JobCrmWriteOptions): Promise<JobCrmCompany>;
  update_company(id: string, patch: Partial<JobCrmCompany>, options?: JobCrmWriteOptions): Promise<JobCrmCompany>;
  create_contact(input: CreateContactInput, options?: JobCrmWriteOptions): Promise<JobCrmContact>;
  update_contact(id: string, patch: Partial<JobCrmContact>, options?: JobCrmWriteOptions): Promise<JobCrmContact>;
  associate_contact(applicationId: string, contactId: string, associated?: boolean, options?: JobCrmWriteOptions): Promise<JobCrmApplication>;
  log_activity(input: LogActivityInput, options?: JobCrmWriteOptions): Promise<JobCrmActivity>;
  schedule_followup(input: { title: string; dueAt: string; description?: string; applicationId?: string; companyId?: string; contactId?: string }, options?: JobCrmWriteOptions): Promise<JobCrmActivity>;
  complete_followup(activityId: string, options?: JobCrmWriteOptions): Promise<JobCrmActivity>;
  add_note(input: AddNoteInput, options?: JobCrmWriteOptions): Promise<JobCrmNote>;
  attach_document(input: { name: string; kind?: JobCrmDocument["kind"]; applicationIds?: string[]; companyId?: string; contactId?: string; referenceUrl?: string; file?: File }, options?: JobCrmWriteOptions): Promise<JobCrmDocument>;
  remove_document(id: string, options?: JobCrmWriteOptions): Promise<void>;
  configure_stages(stages: JobCrmStage[], options?: JobCrmWriteOptions): Promise<JobCrmStage[]>;
  bulk_update_stage(applicationIds: string[], stageId: string, options?: JobCrmWriteOptions): Promise<JobCrmApplication[]>;
  import_applications_csv(csv: string): Promise<{ imported: number; skipped: number; errors: string[] }>;
  export_applications_csv(): Promise<string>;
  export_json_backup(): Promise<JobCrmBackup>;
  restore_json_backup(input: string | unknown): Promise<{ applications: number; companies: number; contacts: number; documents: number }>;
  load_workspace(): Promise<JobCrmWorkspace>;
  get_document_blob(id: string): Promise<Blob | null>;
};

type Runtime = { id: () => string; now: () => string };
const defaultRuntime: Runtime = { id: () => crypto.randomUUID(), now: () => new Date().toISOString() };
const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
const validUrl = (value: string) => { try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; } catch { return false; } };
const asError = (error: unknown) => error instanceof JobCrmError ? error : new JobCrmError("STORAGE", error instanceof Error ? error.message : "The operation could not be completed.");

function base64FromBytes(bytes: Uint8Array): string {
  let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte);
  return typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
}
function bytesFromBase64(value: string): Uint8Array {
  if (typeof atob === "function") return Uint8Array.from(atob(value), char => char.charCodeAt(0));
  return new Uint8Array(Buffer.from(value, "base64"));
}

export function createJobApplicationCrm(repository: JobApplicationCrmRepository = browserJobApplicationCrmRepository, runtime: Runtime = defaultRuntime): JobApplicationCrmApi {
  async function execute<T>(operation: string, targetType: string, targetId: string | undefined, build: (workspace: JobCrmWorkspace, now: string) => { workspace: JobCrmWorkspace; value: T }, options: JobCrmWriteOptions = {}): Promise<T> {
    try {
      return await repository.transactWorkspace(current => {
        const now = runtime.now();
        const receipt = options.idempotencyKey && current.operationReceipts.find(item => item.key === options.idempotencyKey);
        if (receipt) return { workspace: current, value: receipt.value as T };
        const result = build(current, now);
        const next = { ...result.workspace, schemaVersion: current.schemaVersion, revision: current.revision + 1, updatedAt: now,
          auditLog: [...result.workspace.auditLog, { id: runtime.id(), operation, targetType, ...(targetId ? { targetId } : {}), at: now, provenance: "user" as JobCrmProvenance }].slice(-2000),
          operationReceipts: options.idempotencyKey ? [...result.workspace.operationReceipts, { key: options.idempotencyKey, createdAt: now, value: result.value }].slice(-500) : result.workspace.operationReceipts };
        validateJobCrmWorkspace(next);
        return { workspace: next, value: result.value };
      });
    } catch (error) { throw asError(error); }
  }

  function requireRecord<T extends { id: string }>(items: T[], id: string, label: string): T {
    const record = items.find(item => item.id === id); if (!record) throw new JobCrmError("NOT_FOUND", `${label} was not found.`, { id }); return record;
  }
  function linkActivity(workspace: JobCrmWorkspace, activity: JobCrmActivity) {
    return { ...workspace, activities: [activity, ...workspace.activities] };
  }

  return {
    async load_workspace() { return repository.loadWorkspace(); },
    async list_applications(options) { const workspace = await repository.loadWorkspace(); return workspace.applications.filter(app => options?.includeArchived || app.stageId !== "archived"); },
    async get_application(id) { return requireRecord((await repository.loadWorkspace()).applications, id, "Application"); },
    async search_applications(query) { return searchJobCrmApplications(await repository.loadWorkspace(), query); },
    async list_companies() { return (await repository.loadWorkspace()).companies; },
    async get_company(id) { const workspace = await repository.loadWorkspace(), company = requireRecord(workspace.companies, id, "Company"); return { ...company, applications: workspace.applications.filter(app => app.companyId === id), contacts: workspace.contacts.filter(contact => contact.companyId === id) }; },
    async list_contacts() { return (await repository.loadWorkspace()).contacts; },
    async list_activities() { return (await repository.loadWorkspace()).activities.slice().sort((a,b) => b.occurredAt.localeCompare(a.occurredAt)); },
    async list_upcoming_followups(now) { return listUpcomingJobCrmActivities(await repository.loadWorkspace(), now); },
    async get_pipeline_statistics(now) { return getJobCrmStatistics(await repository.loadWorkspace(), now); },
    async create_application(input, options) {
      return execute("create_application", "application", undefined, (workspace, now) => {
        const result = createJobCrmApplication(workspace, input, runtime.id(), now);
        const submitted = result.value.stageId === "applied" ? { id: runtime.id(), type: "application-submitted" as const, title: "Application submitted", description: result.value.position, occurredAt: result.value.appliedAt ?? now.slice(0,10), applicationId: result.value.id, companyId: result.value.companyId, createdAt: now, provenance: "user" as const } : undefined;
        return { workspace: submitted ? linkActivity(result.workspace, submitted) : result.workspace, value: result.value };
      }, options);
    },
    async update_application(id, patch, options) {
      return execute("update_application", "application", id, (workspace, now) => {
        const current = requireRecord(workspace.applications, id, "Application");
        const moved = patch.stageId && patch.stageId !== current.stageId
          ? moveJobCrmApplication(workspace, id, patch.stageId, now)
          : { workspace, value: current };
        const result = updateJobCrmApplication(moved.workspace, id, patch, now);
        const dueAt = result.value.followUpAt;
        if (!Object.prototype.hasOwnProperty.call(patch, "followUpAt") || dueAt === current.followUpAt) return result;
        const prior = current.followUpAt ? result.workspace.activities.filter(item =>
          item.applicationId === id && item.type === "follow-up" && !item.completedAt && item.dueAt === current.followUpAt
        ) : [];
        if (prior.length > 1) throw new JobCrmError("VALIDATION", "Several reminders share this date. Manage them in Activities before changing the application reminder.");
        let activities = result.workspace.activities;
        if (prior[0]) {
          const reminderId = prior[0].id;
          activities = dueAt ? activities.map(item => item.id === reminderId ? { ...item, dueAt } : item)
            : activities.filter(item => item.id !== reminderId);
        } else if (dueAt) {
          const followup: JobCrmActivity = { id: runtime.id(), type: "follow-up", title: result.value.nextAction || "Follow up", description: "Scheduled from the application record.", occurredAt: now, dueAt, applicationId: id, companyId: result.value.companyId, createdAt: now, provenance: "user" };
          activities = [followup, ...activities];
        }
        return { ...result, workspace: { ...result.workspace, activities } };
      }, options);
    },
    async change_application_stage(id, stageId, options) { return execute("change_application_stage", "application", id, (workspace, now) => moveJobCrmApplication(workspace, id, stageId, now), options); },
    async duplicate_application(id, options) {
      return execute("duplicate_application", "application", id, (workspace, now) => {
        const original = requireRecord(workspace.applications, id, "Application"), newId = runtime.id();
        const stageId = workspace.stages.some(stage => stage.id === "interested" && stage.active) ? "interested" : workspace.stages.find(stage => stage.kind === "open" && stage.active)?.id;
        if (!stageId) throw new JobCrmError("INVALID_STAGE", "Add an active stage before duplicating an application.");
        const copy = { ...original, id: newId, stageId, appliedAt: undefined, followUpAt: undefined, archivedFromStageId: undefined,
          contactIds: [...original.contactIds], stageHistory: [{ stageId, enteredAt: now, source: "user" as const }], createdAt: now, updatedAt: now, provenance: "user" as const };
        return { workspace: { ...workspace, applications: [copy, ...workspace.applications] }, value: copy };
      }, options);
    },
    async archive_application(id, options) { return execute("archive_application", "application", id, (workspace, now) => moveJobCrmApplication(workspace, id, "archived", now), options); },
    async restore_application(id, options) { return execute("restore_application", "application", id, (workspace, now) => restoreJobCrmApplication(workspace, id, now), options); },
    async create_company(input, options) {
      return execute("create_company", "company", undefined, (workspace, now) => {
        const name = input.name.trim(); if (!name) throw new JobCrmError("VALIDATION", "Company name is required.");
        const existing = workspace.companies.find(company => normalize(company.name) === normalize(name) || (input.website && company.website && normalize(company.website) === normalize(input.website)));
        if (existing) throw new JobCrmError("DUPLICATE", "A matching company already exists.", { companyId: existing.id });
        const company: JobCrmCompany = { id: runtime.id(), name, website: input.website?.trim() ?? "", industry: input.industry?.trim() ?? "", location: input.location?.trim() ?? "", size: input.size?.trim() ?? "", researchNotes: input.researchNotes?.trim() ?? "", createdAt: now, updatedAt: now, provenance: "user" };
        return { workspace: { ...workspace, companies: [...workspace.companies, company] }, value: company };
      }, options);
    },
    async update_company(id, patch, options) {
      return execute("update_company", "company", id, (workspace, now) => {
        const current = requireRecord(workspace.companies, id, "Company"), name = patch.name?.trim() ?? current.name;
        if (!name) throw new JobCrmError("VALIDATION", "Company name is required.");
        const duplicate = workspace.companies.find(item => item.id !== id && normalize(item.name) === normalize(name));
        if (duplicate) throw new JobCrmError("DUPLICATE", "Another company has that name.", { companyId: duplicate.id });
        const company = { ...current, ...patch, id, name, updatedAt: now };
        return { workspace: { ...workspace, companies: workspace.companies.map(item => item.id === id ? company : item) }, value: company };
      }, options);
    },
    async create_contact(input, options) {
      return execute("create_contact", "contact", undefined, (workspace, now) => {
        const name = input.name.trim(); if (!name) throw new JobCrmError("VALIDATION", "Contact name is required.");
        if (input.companyId && !workspace.companies.some(company => company.id === input.companyId)) throw new JobCrmError("NOT_FOUND", "The selected company was not found.");
        if (input.email && workspace.contacts.some(contact => normalize(contact.email) === normalize(input.email) && contact.companyId === input.companyId)) throw new JobCrmError("DUPLICATE", "This email is already saved for the selected company.", { contactId: workspace.contacts.find(contact => normalize(contact.email) === normalize(input.email) && contact.companyId === input.companyId)?.id });
        const contact: JobCrmContact = { ...input, id: runtime.id(), name, createdAt: now, updatedAt: now, provenance: "user" };
        return { workspace: { ...workspace, contacts: [contact, ...workspace.contacts] }, value: contact };
      }, options);
    },
    async update_contact(id, patch, options) {
      return execute("update_contact", "contact", id, (workspace, now) => {
        const current = requireRecord(workspace.contacts, id, "Contact"), contact = { ...current, ...patch, id, name: patch.name?.trim() ?? current.name, updatedAt: now };
        if (!contact.name.trim()) throw new JobCrmError("VALIDATION", "Contact name is required.");
        if (contact.companyId && !workspace.companies.some(company => company.id === contact.companyId)) throw new JobCrmError("NOT_FOUND", "The selected company was not found.");
        if (contact.email && workspace.contacts.some(item => item.id !== id && normalize(item.email) === normalize(contact.email) && item.companyId === contact.companyId)) throw new JobCrmError("DUPLICATE", "This email is already saved for the selected company.");
        return { workspace: { ...workspace, contacts: workspace.contacts.map(item => item.id === id ? contact : item) }, value: contact };
      }, options);
    },
    async associate_contact(applicationId, contactId, associated = true, options) {
      return execute("associate_contact", "application", applicationId, (workspace, now) => {
        const app = requireRecord(workspace.applications, applicationId, "Application"); requireRecord(workspace.contacts, contactId, "Contact");
        const contactIds = associated ? [...new Set([...app.contactIds, contactId])] : app.contactIds.filter(id => id !== contactId);
        const value = { ...app, contactIds, updatedAt: now };
        return { workspace: { ...workspace, applications: workspace.applications.map(item => item.id === applicationId ? value : item) }, value };
      }, options);
    },
    async log_activity(input, options) {
      return execute("log_activity", "activity", undefined, (workspace, now) => {
        if (!input.title.trim()) throw new JobCrmError("VALIDATION", "Activity title is required.");
        const application = input.applicationId ? requireRecord(workspace.applications, input.applicationId, "Application") : undefined;
        if (input.companyId) requireRecord(workspace.companies, input.companyId, "Company");
        const contact = input.contactId ? requireRecord(workspace.contacts, input.contactId, "Contact") : undefined;
        const companyId = application?.companyId ?? contact?.companyId ?? input.companyId;
        const activity: JobCrmActivity = { ...input, ...(companyId ? { companyId } : {}), id: runtime.id(), title: input.title.trim(), createdAt: now, provenance: "user" };
        let next = linkActivity(workspace, activity);
        if (input.contactId) next = { ...next, contacts: next.contacts.map(contact => contact.id === input.contactId ? { ...contact, lastContactAt: input.occurredAt, updatedAt: now } : contact) };
        return { workspace: next, value: activity };
      }, options);
    },
    async schedule_followup(input, options) {
      if (!Number.isFinite(Date.parse(input.dueAt))) throw new JobCrmError("VALIDATION", "Choose a valid follow-up date and time.");
      const dueAt = new Date(input.dueAt).toISOString();
      return execute("schedule_followup", "activity", undefined, (workspace, now) => {
        if (!input.title.trim()) throw new JobCrmError("VALIDATION", "Follow-up title is required.");
        const application = input.applicationId ? requireRecord(workspace.applications, input.applicationId, "Application") : undefined;
        if (input.companyId) requireRecord(workspace.companies, input.companyId, "Company");
        const contact = input.contactId ? requireRecord(workspace.contacts, input.contactId, "Contact") : undefined;
        const companyId = application?.companyId ?? contact?.companyId ?? input.companyId;
        const activity: JobCrmActivity = { id: runtime.id(), type: "follow-up", title: input.title.trim(), description: input.description?.trim() ?? "", occurredAt: now, dueAt, ...(input.applicationId ? { applicationId: input.applicationId } : {}), ...(companyId ? { companyId } : {}), ...(input.contactId ? { contactId: input.contactId } : {}), createdAt: now, provenance: "user" };
        let next = linkActivity(workspace, activity);
        if (input.applicationId) next = { ...next, applications: next.applications.map(app => app.id === input.applicationId ? { ...app, followUpAt: dueAt, updatedAt: now } : app) };
        if (input.contactId) next = { ...next, contacts: next.contacts.map(contact => contact.id === input.contactId ? { ...contact, nextFollowUpAt: dueAt, updatedAt: now } : contact) };
        return { workspace: next, value: activity };
      }, options);
    },
    async complete_followup(activityId, options) {
      return execute("complete_followup", "activity", activityId, (workspace, now) => {
        const activity = requireRecord(workspace.activities, activityId, "Activity");
        const value = activity.completedAt ? activity : { ...activity, completedAt: now };
        const applications = activity.applicationId ? workspace.applications.map(app => app.id === activity.applicationId && app.followUpAt === activity.dueAt ? { ...app, followUpAt: undefined, updatedAt: now } : app) : workspace.applications;
        const contacts = activity.contactId ? workspace.contacts.map(contact => contact.id === activity.contactId && contact.nextFollowUpAt === activity.dueAt ? { ...contact, nextFollowUpAt: undefined, updatedAt: now } : contact) : workspace.contacts;
        return { workspace: { ...workspace, activities: workspace.activities.map(item => item.id === activityId ? value : item), applications, contacts }, value };
      }, options);
    },
    async add_note(input, options) {
      return execute("add_note", "note", undefined, (workspace, now) => {
        if (!input.body.trim()) throw new JobCrmError("VALIDATION", "Note cannot be empty.");
        if (input.applicationId) requireRecord(workspace.applications, input.applicationId, "Application");
        if (input.companyId) requireRecord(workspace.companies, input.companyId, "Company");
        if (input.contactId) requireRecord(workspace.contacts, input.contactId, "Contact");
        const note: JobCrmNote = { ...input, id: runtime.id(), body: input.body.trim(), createdAt: now, provenance: "user" };
        const activity: JobCrmActivity = { id: runtime.id(), type: "note", title: "Note added", description: note.body, occurredAt: now, ...(note.applicationId ? { applicationId: note.applicationId } : {}), ...(note.companyId ? { companyId: note.companyId } : {}), ...(note.contactId ? { contactId: note.contactId } : {}), createdAt: now, provenance: "user" };
        return { workspace: linkActivity({ ...workspace, notes: [note, ...workspace.notes] }, activity), value: note };
      }, options);
    },
    async attach_document(input, options) {
      const now = runtime.now(), id = runtime.id();
      if (!input.name.trim()) throw new JobCrmError("VALIDATION", "Document name is required.");
      if (input.referenceUrl && !validUrl(input.referenceUrl)) throw new JobCrmError("VALIDATION", "Document links must use a valid HTTP or HTTPS URL.");
      if (!input.file && !input.referenceUrl) throw new JobCrmError("VALIDATION", "Choose a local file or enter a document link.");
      if (input.kind === "resume" && (!input.file || input.referenceUrl)) throw new JobCrmError("VALIDATION", "Save the résumé as a local file, not a link.");
      if (input.kind === "resume" && input.file && (input.file.size === 0 || input.file.size > 10 * 1024 * 1024)) throw new JobCrmError("VALIDATION", "Choose a nonempty résumé file up to 10 MB.");
      const document: JobCrmDocument = { ...(input.kind === "resume" ? { kind: input.kind, originalFilename: input.file?.name } : {}), id, name: input.name.trim(), mimeType: input.file?.type || "application/octet-stream", size: input.file?.size ?? 0, applicationIds: [...new Set(input.applicationIds ?? [])], ...(input.companyId ? { companyId: input.companyId } : {}), ...(input.contactId ? { contactId: input.contactId } : {}), ...(input.referenceUrl ? { referenceUrl: input.referenceUrl.trim() } : {}), storage: input.file ? "local" : "reference", createdAt: now, provenance: "user" };
      if (input.file) await repository.putAttachment({ id, blob: input.file, name: document.name, mimeType: document.mimeType, size: document.size, createdAt: now });
      try {
        const saved = await execute("attach_document", "document", id, (workspace) => {
          for (const applicationId of document.applicationIds) requireRecord(workspace.applications, applicationId, "Application");
          if (document.companyId) requireRecord(workspace.companies, document.companyId, "Company");
          if (document.contactId) requireRecord(workspace.contacts, document.contactId, "Contact");
          return { workspace: { ...workspace, documents: [document, ...workspace.documents] }, value: document };
        }, options);
        return saved;
      } catch (error) { if (input.file) await repository.deleteAttachment(id).catch(() => undefined); throw error; }
    },
    async remove_document(id, options) {
      await execute("remove_document", "document", id, workspace => {
        requireRecord(workspace.documents, id, "Document"); return { workspace: { ...workspace, documents: workspace.documents.filter(item => item.id !== id) }, value: undefined };
      }, options);
      await repository.deleteAttachment(id).catch(() => undefined);
    },
    async configure_stages(stages, options) {
      return execute("configure_stages", "pipeline", undefined, workspace => {
        const ids = new Set<string>(), names = new Set<string>();
        for (const stage of stages) {
          const id = stage.id.trim(), name = stage.name.trim();
          if (!id || !name || ids.has(id) || names.has(normalize(name))) throw new JobCrmError("VALIDATION", "Pipeline stage names and identifiers must be unique and non-empty.");
          ids.add(id); names.add(normalize(name));
        }
        if (!stages.some(stage => stage.id === "archived" && stage.kind === "archived" && stage.active)) throw new JobCrmError("VALIDATION", "Keep an active Archived stage in the pipeline.");
        for (const app of workspace.applications) if (!stages.some(stage => stage.id === app.stageId && stage.active)) throw new JobCrmError("VALIDATION", `Move ${app.position} out of its current stage before hiding or removing that stage.`, { applicationId: app.id, stageId: app.stageId });
        const value = stages.map((stage, position) => ({ ...stage, name: stage.name.trim(), position }));
        return { workspace: { ...workspace, stages: value }, value };
      }, options);
    },
    async bulk_update_stage(applicationIds, stageId, options) {
      return execute("bulk_update_stage", "application", undefined, (workspace, now) => {
        let next = workspace; const values: JobCrmApplication[] = [];
        for (const id of [...new Set(applicationIds)]) { const result = moveJobCrmApplication(next, id, stageId, now); next = result.workspace; values.push(result.value); }
        return { workspace: next, value: values };
      }, options);
    },
    async import_applications_csv(csv) {
      const records = parseApplicationsCsv(csv), errors: string[] = []; let imported = 0, skipped = 0;
      for (const [index, parseRow] of records.entries()) {
        try {
          const row = parseRow();
          if (!row.position || !row.companyName) throw new JobCrmError("IMPORT", "company and position are required.");
          const existingStage = (await repository.loadWorkspace()).stages.find(stage => normalize(stage.name) === normalize(row.stageName));
          const stageId = existingStage?.id ?? row.stageId ?? (!row.stageName ? "interested" : undefined);
          if (!stageId) throw new JobCrmError("IMPORT", `Unknown stage “${row.stageName}”. Add that stage or use a recognized stage name.`);
          const appliedAt = parseCsvDate(row.appliedAt, "application date"), closingAt = parseCsvDate(row.closingAt, "closing date"), followUpAt = parseCsvDate(row.followUpAt, "follow-up date");
          await execute("import_csv_application", "application", undefined, (workspace, now) => {
            const result = createJobCrmApplication(workspace, {
              companyName: row.companyName, position: row.position, postingUrl: row.postingUrl, description: row.description, location: row.location,
              workArrangement: row.workArrangement, employmentType: row.employmentType, compensationMin: row.compensationMin, compensationMax: row.compensationMax,
              compensationCurrency: row.compensationCurrency, appliedAt, closingAt, stageId, priority: row.priority, applicationSource: row.applicationSource,
              nextAction: row.nextAction, followUpAt, notes: row.notes, rejectionReason: row.rejectionReason, withdrawalReason: row.withdrawalReason,
            }, runtime.id(), now, "csv-import");
            const activities = [...result.workspace.activities];
            if (result.value.stageId === "applied" && result.value.appliedAt) activities.unshift({ id: runtime.id(), type: "application-submitted", title: "Application submitted", description: result.value.position, occurredAt: result.value.appliedAt, applicationId: result.value.id, companyId: result.value.companyId, createdAt: now, provenance: "csv-import" });
            if (result.value.followUpAt) activities.unshift({ id: runtime.id(), type: "follow-up", title: result.value.nextAction || "Follow up", description: "Imported from CSV.", occurredAt: now, dueAt: result.value.followUpAt, applicationId: result.value.id, companyId: result.value.companyId, createdAt: now, provenance: "csv-import" });
            return { workspace: { ...result.workspace, activities }, value: result.value };
          });
          imported++;
        } catch (error) { skipped++; errors.push(`Row ${index + 2}: ${error instanceof Error ? error.message : "Import failed."}`); }
      }
      return { imported, skipped, errors };
    },
    async export_applications_csv() {
      const workspace = await repository.loadWorkspace();
      const header = ["company", "position", "stage", "postingUrl", "description", "location", "workArrangement", "employmentType", "compensationMin", "compensationMax", "compensationCurrency", "applicationSource", "appliedAt", "closingAt", "priority", "nextAction", "followUpAt", "notes", "rejectionReason", "withdrawalReason"];
      const rows = workspace.applications.map(app => [workspace.companies.find(company => company.id === app.companyId)?.name ?? "", app.position, workspace.stages.find(stage => stage.id === app.stageId)?.name ?? app.stageId, app.postingUrl, app.description, app.location, app.workArrangement, app.employmentType, app.compensationMin ?? "", app.compensationMax ?? "", app.compensationCurrency, app.applicationSource, app.appliedAt ?? "", app.closingAt ?? "", app.priority, app.nextAction, app.followUpAt ?? "", app.notes, app.rejectionReason, app.withdrawalReason]);
      return [header, ...rows].map(row => row.map(value => csvCell(String(value))).join(",")).join("\r\n");
    },
    async export_json_backup() {
      const workspace = await repository.loadWorkspace(), stored = await repository.listAttachments();
      const attachments = await Promise.all(stored.map(async item => ({ id: item.id, name: item.name, mimeType: item.mimeType, size: item.size, createdAt: item.createdAt, base64: base64FromBytes(new Uint8Array(await item.blob.arrayBuffer())) })));
      return { format: "lycium-job-application-crm", schemaVersion: workspace.schemaVersion, exportedAt: runtime.now(), workspace, attachments };
    },
    async restore_json_backup(input) {
      const raw = typeof input === "string" ? JSON.parse(input) as unknown : input;
      if (!raw || typeof raw !== "object" || (raw as Record<string, unknown>).format !== "lycium-job-application-crm") throw new JobCrmError("IMPORT", "This file is not a Lycium Job CRM backup.");
      const backup = raw as JobCrmBackup, workspace = parseJobCrmWorkspace(backup.workspace); const attachments: JobCrmStoredAttachment[] = [];
      for (const item of Array.isArray(backup.attachments) ? backup.attachments : []) {
        if (!item.id || !item.name || typeof item.base64 !== "string") throw new JobCrmError("IMPORT", "A document attachment in the backup is incomplete.");
        const bytes = bytesFromBase64(item.base64); attachments.push({ id: item.id, name: item.name, mimeType: item.mimeType || "application/octet-stream", size: item.size ?? bytes.byteLength, createdAt: item.createdAt || runtime.now(), blob: new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: item.mimeType || "application/octet-stream" }) });
      }
      for (const document of workspace.documents) if (document.storage === "local" && !attachments.some(item => item.id === document.id)) throw new JobCrmError("IMPORT", `Backup is missing the file for “${document.name}”.`, { documentId: document.id });
      await repository.replaceAll(workspace, attachments);
      return { applications: workspace.applications.length, companies: workspace.companies.length, contacts: workspace.contacts.length, documents: workspace.documents.length };
    },
    async get_document_blob(id) { return (await repository.getAttachment(id))?.blob ?? null; },
  };
}

function csvCell(value: string): string { return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value; }
function parseCsvDate(value: string, label: string): string | undefined {
  if (!value.trim()) return undefined;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new JobCrmError("IMPORT", `Invalid ${label}: “${value}”.`);
  return /^\d{4}-\d\d-\d\d$/.test(value) ? value : new Date(timestamp).toISOString();
}
function parseCsvNumber(value: string, label: string): number | undefined {
  if (!value.trim()) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new JobCrmError("IMPORT", `Invalid ${label}: “${value}”.`);
  return number;
}
type CsvApplication = {
  companyName: string; position: string; postingUrl: string; description: string; location: string;
  workArrangement: JobCrmApplication["workArrangement"]; employmentType: string; compensationMin?: number; compensationMax?: number;
  compensationCurrency: string; applicationSource: string; appliedAt: string; closingAt: string; followUpAt: string;
  stageId?: string; stageName: string; priority: JobCrmApplication["priority"]; nextAction: string; notes: string;
  rejectionReason: string; withdrawalReason: string;
};
function parseApplicationsCsv(csv: string): Array<() => CsvApplication> {
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted && char === '"' && csv[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === ",") { row.push(field); field = ""; }
    else if (!quoted && (char === "\n" || char === "\r")) { if (char === "\r" && csv[i + 1] === "\n") i++; row.push(field); if (row.some(cell => cell.trim())) rows.push(row); row = []; field = ""; }
    else field += char;
  }
  if (quoted) throw new JobCrmError("IMPORT", "The CSV contains an unclosed quoted field.");
  if (field || row.length) { row.push(field); rows.push(row); }
  if (rows.length < 2) return [];
  const header = rows[0].map(value => normalize(value.replace(/^\uFEFF/, "")).replace(/[^a-z0-9]/g, ""));
  const find = (...aliases: string[]) => header.findIndex(name => aliases.some(alias => name === alias));
  const company = find("company", "companyname", "employer"), position = find("position", "title", "role", "jobtitle");
  if (company < 0 || position < 0) throw new JobCrmError("IMPORT", "CSV must include Company and Position columns.");
  const column = (line: string[], ...aliases: string[]) => { const index = find(...aliases); return index >= 0 ? line[index]?.trim() ?? "" : ""; };
  const stageAliases: Record<string, string> = { interested: "interested", researching: "researching", "preparing application": "preparing", preparing: "preparing", applied: "applied", "recruiter screening": "recruiter-screening", "recruiter-screen": "recruiter-screening", interview: "interviewing", interviewing: "interviewing", "final interview": "final-interview", offer: "offer-received", "offer received": "offer-received", accepted: "accepted", rejected: "rejected", withdrawn: "withdrawn", archived: "archived", saved: "interested" };
  // Validate fields inside the import loop so one bad record does not discard valid rows.
  return rows.slice(1).map(line => () => {
    const stageName = column(line,"stage","status");
    const arrangement = column(line,"workarrangement","arrangement").toLowerCase();
    const priority = column(line,"priority").toLowerCase();
    if (arrangement && !["onsite", "hybrid", "remote", "unspecified"].includes(arrangement)) throw new JobCrmError("IMPORT", `Unsupported work arrangement “${arrangement}”.`);
    if (priority && !["low", "normal", "high", "urgent"].includes(priority)) throw new JobCrmError("IMPORT", `Unsupported priority “${priority}”.`);
    return {
      companyName: line[company]?.trim() ?? "", position: line[position]?.trim() ?? "", postingUrl: column(line,"postingurl","url","joburl","link"),
      description: column(line,"description","jobdescription"), location: column(line,"location","city"),
      workArrangement: (arrangement || "unspecified") as JobCrmApplication["workArrangement"],
      employmentType: column(line,"employmenttype","type"), compensationMin: parseCsvNumber(column(line,"compensationmin","salarymin"),"minimum compensation"),
      compensationMax: parseCsvNumber(column(line,"compensationmax","salarymax"),"maximum compensation"), compensationCurrency: column(line,"compensationcurrency","currency") || "USD",
      appliedAt: column(line,"appliedat","applicationdate","dateapplied"), closingAt: column(line,"closingat","closingdate","deadline"),
      followUpAt: column(line,"followupat","followupdate","followup"), stageId: stageAliases[normalize(stageName)], stageName,
      priority: (priority || "normal") as JobCrmApplication["priority"], applicationSource: column(line,"applicationsource","source"),
      nextAction: column(line,"nextaction","nextstep"), notes: column(line,"notes"), rejectionReason: column(line,"rejectionreason"), withdrawalReason: column(line,"withdrawalreason"),
    };
  });
}
