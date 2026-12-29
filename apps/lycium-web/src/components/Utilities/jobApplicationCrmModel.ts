/** UI-independent contracts and deterministic operations for Lycium's local job-search CRM. */
export const JOB_CRM_SCHEMA_VERSION = 2;
export const LEGACY_JOB_TRACKER_KEY = "lycium-job-tracker-v1";

export type JobCrmStageKind = "open" | "won" | "lost" | "archived";
export type JobCrmStage = { id: string; name: string; kind: JobCrmStageKind; position: number; active: boolean };
export type JobCrmPriority = "low" | "normal" | "high" | "urgent";
export type JobCrmProvenance = "user" | "legacy-import" | "csv-import" | "json-restore";
export type JobCrmStageChange = { stageId: string; enteredAt: string; exitedAt?: string; source: JobCrmProvenance };
export type JobCrmCompany = {
  id: string; name: string; website: string; industry: string; location: string; size: string; researchNotes: string;
  createdAt: string; updatedAt: string; provenance: JobCrmProvenance;
};
export type JobCrmContact = {
  id: string; companyId?: string; name: string; position: string; email: string; phone: string; linkedInUrl: string;
  relationship: "recruiter" | "hiring-manager" | "interviewer" | "employee" | "referral" | "other";
  notes: string; lastContactAt?: string; nextFollowUpAt?: string; createdAt: string; updatedAt: string; provenance: JobCrmProvenance;
};
export type JobCrmApplication = {
  id: string; companyId: string; position: string; postingUrl: string; description: string; location: string;
  workArrangement: "onsite" | "hybrid" | "remote" | "unspecified"; employmentType: string;
  compensationMin?: number; compensationMax?: number; compensationCurrency: string; applicationSource: string;
  appliedAt?: string; closingAt?: string; stageId: string; priority: JobCrmPriority; nextAction: string;
  followUpAt?: string; contactIds: string[]; notes: string; rejectionReason: string; withdrawalReason: string;
  archivedFromStageId?: string; stageHistory: JobCrmStageChange[]; createdAt: string; updatedAt: string; provenance: JobCrmProvenance;
};
export type JobCrmActivityType =
  | "application-submitted" | "email-sent" | "email-received" | "phone-call" | "recruiter-screening"
  | "interview" | "follow-up" | "referral" | "note" | "stage-transition" | "offer" | "rejection" | "other";
export type JobCrmActivity = {
  id: string; type: JobCrmActivityType; title: string; description: string; occurredAt: string; dueAt?: string;
  completedAt?: string; applicationId?: string; companyId?: string; contactId?: string; createdAt: string;
  provenance: JobCrmProvenance;
};
export type JobCrmNote = {
  id: string; body: string; createdAt: string; applicationId?: string; companyId?: string; contactId?: string;
  provenance: JobCrmProvenance;
};
export type JobCrmDocument = {
  id: string; name: string; mimeType: string; size: number; applicationIds: string[]; companyId?: string; contactId?: string;
  referenceUrl?: string; kind?: "resume"; originalFilename?: string; storage: "local" | "reference"; createdAt: string; provenance: JobCrmProvenance;
};
export type JobCrmOperationReceipt = { key: string; createdAt: string; value: unknown };
export type JobCrmAuditEntry = { id: string; operation: string; targetType: string; targetId?: string; at: string; provenance: JobCrmProvenance };
export type JobCrmWorkspace = {
  schemaVersion: number; revision: number; createdAt: string; updatedAt: string; stages: JobCrmStage[];
  companies: JobCrmCompany[]; contacts: JobCrmContact[]; applications: JobCrmApplication[];
  activities: JobCrmActivity[]; notes: JobCrmNote[]; documents: JobCrmDocument[]; operationReceipts: JobCrmOperationReceipt[]; auditLog: JobCrmAuditEntry[];
};

export class JobCrmError extends Error {
  readonly code: "VALIDATION" | "NOT_FOUND" | "DUPLICATE" | "INVALID_STAGE" | "STORAGE" | "IMPORT";
  readonly details: Record<string, unknown>;
  constructor(code: "VALIDATION" | "NOT_FOUND" | "DUPLICATE" | "INVALID_STAGE" | "STORAGE" | "IMPORT", message: string, details: Record<string, unknown> = {}) {
    super(message); this.name = "JobCrmError"; this.code = code; this.details = details;
  }
  toJSON() { return { code: this.code, message: this.message, details: this.details }; }
}

export const DEFAULT_JOB_CRM_STAGES: JobCrmStage[] = [
  ["interested", "Interested", "open"], ["researching", "Researching", "open"], ["preparing", "Preparing application", "open"],
  ["applied", "Applied", "open"], ["recruiter-screening", "Recruiter screening", "open"], ["interviewing", "Interviewing", "open"],
  ["final-interview", "Final interview", "open"], ["offer-received", "Offer received", "open"], ["accepted", "Accepted", "won"],
  ["rejected", "Rejected", "lost"], ["withdrawn", "Withdrawn", "lost"], ["archived", "Archived", "archived"],
].map(([id, name, kind], position) => ({ id, name, kind: kind as JobCrmStageKind, position, active: true }));

export function createEmptyJobCrmWorkspace(now = new Date().toISOString()): JobCrmWorkspace {
  return { schemaVersion: JOB_CRM_SCHEMA_VERSION, revision: 0, createdAt: now, updatedAt: now, stages: DEFAULT_JOB_CRM_STAGES.map(stage => ({ ...stage })), companies: [], contacts: [], applications: [], activities: [], notes: [], documents: [], operationReceipts: [], auditLog: [] };
}

const text = (value: unknown) => typeof value === "string" ? value : "";
const validDate = (value: unknown): string | undefined => typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;
const cleanId = (value: unknown) => text(value).trim();
const normalized = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
const legacyStage: Record<string, string> = { Applied: "applied", Interview: "interviewing", Offer: "offer-received", Rejected: "rejected" };

/** Migrate legacy records without dropping IDs, company, role, stage, or follow-up date. */
export function migrateLegacyJobTracker(value: unknown, now = new Date().toISOString()): JobCrmWorkspace {
  const workspace = createEmptyJobCrmWorkspace(now);
  if (!Array.isArray(value)) return workspace;
  const companies = new Map<string, JobCrmCompany>();
  for (const [index, raw] of value.entries()) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>, name = text(row.company).trim(), position = text(row.role).trim();
    if (!name || !position) continue;
    const key = normalized(name); let company = companies.get(key);
    if (!company) {
      company = { id: `company-legacy-${index}`, name, website: "", industry: "", location: "", size: "", researchNotes: "", createdAt: now, updatedAt: now, provenance: "legacy-import" };
      companies.set(key, company);
    }
    const oldStage = text(row.stage), stageId = legacyStage[oldStage] ?? "applied";
    const followUp = validDate(row.followUp);
    const id = cleanId(row.id) || `application-legacy-${index}`;
    workspace.applications.push({
      id, companyId: company.id, position, postingUrl: "", description: "", location: "", workArrangement: "unspecified", employmentType: "",
      compensationCurrency: "USD", applicationSource: "", stageId, priority: "normal", nextAction: "", ...(followUp ? { followUpAt: followUp } : {}),
      contactIds: [], notes: "", rejectionReason: "", withdrawalReason: "", stageHistory: [{ stageId, enteredAt: now, source: "legacy-import" }],
      createdAt: now, updatedAt: now, provenance: "legacy-import",
    });
    if (followUp) workspace.activities.push({ id: `${id}-legacy-follow-up`, type: "follow-up", title: "Follow up", description: "Migrated from the previous Job Application Tracker.", occurredAt: now, dueAt: followUp, applicationId: id, companyId: company.id, createdAt: now, provenance: "legacy-import" });
  }
  workspace.companies = [...companies.values()];
  return workspace;
}

function asArray<T>(value: unknown): T[] { return Array.isArray(value) ? value as T[] : []; }

/** Upgrade known stored schema versions and reject malformed/unsupported backups. */
export function parseJobCrmWorkspace(input: unknown, now = new Date().toISOString()): JobCrmWorkspace {
  if (!input || typeof input !== "object") throw new JobCrmError("IMPORT", "The backup must contain a Lycium Job CRM object.");
  const value = input as Record<string, unknown>;
  if (Array.isArray(input)) return migrateLegacyJobTracker(input, now);
  const version = typeof value.schemaVersion === "number" ? value.schemaVersion : 1;
  if (version > JOB_CRM_SCHEMA_VERSION || version < 1) throw new JobCrmError("IMPORT", `Unsupported Job CRM schema version: ${version}.`);
  if (version === 1 && Array.isArray(value.apps)) return migrateLegacyJobTracker(value.apps, now);
  const stages = asArray<JobCrmStage>(value.stages);
  const result: JobCrmWorkspace = {
    schemaVersion: JOB_CRM_SCHEMA_VERSION, revision: Number.isFinite(value.revision) ? Number(value.revision) : 0,
    createdAt: validDate(value.createdAt) ?? now, updatedAt: validDate(value.updatedAt) ?? now,
    stages: stages.length ? stages : DEFAULT_JOB_CRM_STAGES.map(stage => ({ ...stage })),
    companies: asArray<JobCrmCompany>(value.companies), contacts: asArray<JobCrmContact>(value.contacts),
    applications: asArray<JobCrmApplication>(value.applications), activities: asArray<JobCrmActivity>(value.activities),
    notes: asArray<JobCrmNote>(value.notes), documents: asArray<JobCrmDocument>(value.documents), operationReceipts: asArray<JobCrmOperationReceipt>(value.operationReceipts), auditLog: asArray<JobCrmAuditEntry>(value.auditLog),
  };
  validateJobCrmWorkspace(result);
  return result;
}

export function validateJobCrmWorkspace(workspace: JobCrmWorkspace): void {
  const unique = (items: { id: string }[], kind: string) => {
    const ids = new Set<string>();
    for (const item of items) {
      if (!cleanId(item.id)) throw new JobCrmError("IMPORT", `A ${kind} record has no identifier.`);
      if (ids.has(item.id)) throw new JobCrmError("IMPORT", `Duplicate ${kind} identifier: ${item.id}.`, { id: item.id });
      ids.add(item.id);
    }
  };
  unique(workspace.stages, "stage"); unique(workspace.companies, "company"); unique(workspace.contacts, "contact");
  unique(workspace.applications, "application"); unique(workspace.activities, "activity"); unique(workspace.notes, "note"); unique(workspace.documents, "document");
  const stageIds = new Set(workspace.stages.map(stage => stage.id)), companyIds = new Set(workspace.companies.map(company => company.id));
  const contactIds = new Set(workspace.contacts.map(contact => contact.id)), applicationIds = new Set(workspace.applications.map(application => application.id));
  if (!stageIds.has("archived")) throw new JobCrmError("IMPORT", "The pipeline must retain an Archived stage.");
  for (const app of workspace.applications) {
    if (!companyIds.has(app.companyId)) throw new JobCrmError("IMPORT", `Application ${app.id} refers to a missing company.`, { applicationId: app.id, companyId: app.companyId });
    if (!stageIds.has(app.stageId)) throw new JobCrmError("IMPORT", `Application ${app.id} refers to a missing stage.`, { applicationId: app.id, stageId: app.stageId });
    if (app.contactIds.some(id => !contactIds.has(id))) throw new JobCrmError("IMPORT", `Application ${app.id} refers to a missing contact.`);
  }
  for (const contact of workspace.contacts) if (contact.companyId && !companyIds.has(contact.companyId)) throw new JobCrmError("IMPORT", `Contact ${contact.id} refers to a missing company.`);
  for (const activity of workspace.activities) if (activity.applicationId && !applicationIds.has(activity.applicationId)) throw new JobCrmError("IMPORT", `Activity ${activity.id} refers to a missing application.`);
}

export type JobCrmApplicationDraft = {
  companyId?: string; companyName?: string; position: string; postingUrl?: string; description?: string; location?: string;
  workArrangement?: JobCrmApplication["workArrangement"]; employmentType?: string; compensationMin?: number; compensationMax?: number;
  compensationCurrency?: string; applicationSource?: string; appliedAt?: string; closingAt?: string; stageId?: string;
  priority?: JobCrmPriority; nextAction?: string; followUpAt?: string; contactIds?: string[]; notes?: string;
  rejectionReason?: string; withdrawalReason?: string;
};

export function createJobCrmApplication(workspace: JobCrmWorkspace, input: JobCrmApplicationDraft, id: string, now: string, provenance: JobCrmProvenance = "user"):
  { workspace: JobCrmWorkspace; value: JobCrmApplication } {
  const position = input.position.trim(); if (!position) throw new JobCrmError("VALIDATION", "Position title is required.");
  let company = input.companyId ? workspace.companies.find(item => item.id === input.companyId) : undefined;
  const companyName = input.companyName?.trim();
  if (!company && companyName) company = workspace.companies.find(item => normalized(item.name) === normalized(companyName));
  if (!company && companyName) {
    company = { id: `company-${id}`, name: companyName, website: "", industry: "", location: "", size: "", researchNotes: "", createdAt: now, updatedAt: now, provenance };
    workspace = { ...workspace, companies: [...workspace.companies, company] };
  }
  if (!company) throw new JobCrmError("VALIDATION", "Choose an existing company or enter a company name.");
  const url = input.postingUrl?.trim() ?? "";
  const duplicate = workspace.applications.find(app => app.stageId !== "archived" && (
    (url && normalized(app.postingUrl) === normalized(url)) ||
    (app.companyId === company!.id && normalized(app.position) === normalized(position) && normalized(app.location) === normalized(input.location ?? ""))
  ));
  if (duplicate) throw new JobCrmError("DUPLICATE", "A matching application already exists.", { applicationId: duplicate.id, companyId: duplicate.companyId });
  const stageId = input.stageId ?? "interested";
  if (!workspace.stages.some(stage => stage.id === stageId && stage.active)) throw new JobCrmError("INVALID_STAGE", "Select an active pipeline stage.", { stageId });
  const appliedAt = validDate(input.appliedAt) ?? (stageId === "applied" ? now : undefined);
  const app: JobCrmApplication = {
    id, companyId: company.id, position, postingUrl: url, description: input.description?.trim() ?? "", location: input.location?.trim() ?? "",
    workArrangement: input.workArrangement ?? "unspecified", employmentType: input.employmentType?.trim() ?? "",
    ...(Number.isFinite(input.compensationMin) ? { compensationMin: input.compensationMin } : {}),
    ...(Number.isFinite(input.compensationMax) ? { compensationMax: input.compensationMax } : {}),
    compensationCurrency: input.compensationCurrency?.trim().toUpperCase() || "USD", applicationSource: input.applicationSource?.trim() ?? "",
    ...(appliedAt ? { appliedAt } : {}), ...(validDate(input.closingAt) ? { closingAt: validDate(input.closingAt) } : {}),
    stageId, priority: input.priority ?? "normal", nextAction: input.nextAction?.trim() ?? "", ...(validDate(input.followUpAt) ? { followUpAt: validDate(input.followUpAt) } : {}),
    contactIds: [...new Set((input.contactIds ?? []).filter(contactId => workspace.contacts.some(contact => contact.id === contactId)))],
    notes: input.notes?.trim() ?? "", rejectionReason: input.rejectionReason?.trim() ?? "", withdrawalReason: input.withdrawalReason?.trim() ?? "",
    stageHistory: [{ stageId, enteredAt: now, source: provenance }], createdAt: now, updatedAt: now, provenance,
  };
  return { workspace: { ...workspace, applications: [app, ...workspace.applications] }, value: app };
}

export function updateJobCrmApplication(workspace: JobCrmWorkspace, id: string, patch: Partial<JobCrmApplication>, now: string): { workspace: JobCrmWorkspace; value: JobCrmApplication } {
  const current = workspace.applications.find(app => app.id === id); if (!current) throw new JobCrmError("NOT_FOUND", "Application was not found.", { id });
  const next = { ...current, ...patch, id, updatedAt: now };
  if (!next.position.trim()) throw new JobCrmError("VALIDATION", "Position title is required.");
  if (!workspace.companies.some(company => company.id === next.companyId)) throw new JobCrmError("VALIDATION", "Choose an existing company.");
  if (!workspace.stages.some(stage => stage.id === next.stageId && stage.active)) throw new JobCrmError("INVALID_STAGE", "Select an active pipeline stage.");
  if (next.contactIds.some(contactId => !workspace.contacts.some(contact => contact.id === contactId))) throw new JobCrmError("VALIDATION", "An associated contact no longer exists.");
  if (next.compensationMin !== undefined && next.compensationMax !== undefined && next.compensationMax < next.compensationMin) throw new JobCrmError("VALIDATION", "Maximum compensation must be at least the minimum.");
  const duplicate = workspace.applications.find(app => app.id !== id && app.stageId !== "archived" && (
    (next.postingUrl && normalized(app.postingUrl) === normalized(next.postingUrl)) ||
    (app.companyId === next.companyId && normalized(app.position) === normalized(next.position) && normalized(app.location) === normalized(next.location))
  ));
  if (duplicate) throw new JobCrmError("DUPLICATE", "A matching application already exists.", { applicationId: duplicate.id, companyId: duplicate.companyId });
  return { workspace: { ...workspace, applications: workspace.applications.map(app => app.id === id ? next : app) }, value: next };
}

export function moveJobCrmApplication(workspace: JobCrmWorkspace, id: string, stageId: string, now: string, source: JobCrmProvenance = "user"): { workspace: JobCrmWorkspace; value: JobCrmApplication } {
  const current = workspace.applications.find(app => app.id === id); if (!current) throw new JobCrmError("NOT_FOUND", "Application was not found.", { id });
  if (current.stageId === stageId) return { workspace, value: current };
  const stage = workspace.stages.find(item => item.id === stageId && item.active); if (!stage) throw new JobCrmError("INVALID_STAGE", "Select an active pipeline stage.", { stageId });
  const history = current.stageHistory.map((entry, index) => index === current.stageHistory.length - 1 && !entry.exitedAt ? { ...entry, exitedAt: now } : entry);
  const updated = { ...current, stageId, stageHistory: [...history, { stageId, enteredAt: now, source }], updatedAt: now,
    ...(stageId === "applied" && !current.appliedAt ? { appliedAt: now.slice(0, 10) } : {}),
    ...(stageId === "archived" ? { archivedFromStageId: current.stageId } : {}) };
  const activity: JobCrmActivity = { id: `activity-${id}-${now}-${updated.stageHistory.length}`, type: "stage-transition", title: `Moved to ${stage.name}`, description: `${current.position} · ${workspace.companies.find(company => company.id === current.companyId)?.name ?? "Company"}`, occurredAt: now, applicationId: id, companyId: current.companyId, createdAt: now, provenance: source };
  return { workspace: { ...workspace, applications: workspace.applications.map(app => app.id === id ? updated : app), activities: [activity, ...workspace.activities] }, value: updated };
}

export function restoreJobCrmApplication(workspace: JobCrmWorkspace, id: string, now: string): { workspace: JobCrmWorkspace; value: JobCrmApplication } {
  const app = workspace.applications.find(item => item.id === id); if (!app) throw new JobCrmError("NOT_FOUND", "Application was not found.", { id });
  const restoreId = app.archivedFromStageId && workspace.stages.some(stage => stage.id === app.archivedFromStageId && stage.active)
    ? app.archivedFromStageId
    : workspace.stages.find(stage => stage.id === "interested" && stage.active)?.id ?? workspace.stages.find(stage => stage.kind === "open" && stage.active)?.id;
  if (!restoreId) throw new JobCrmError("INVALID_STAGE", "Add an active in-progress stage before restoring this application.");
  return moveJobCrmApplication(workspace, id, restoreId, now);
}

export type JobCrmStatistics = {
  total: number; active: number; byStage: { stage: JobCrmStage; count: number }[]; appliedDenominator: number;
  responded: number; responseRate: number | null; interviewed: number; interviewRate: number | null;
  offers: number; offerRate: number | null; averageResponseDays: number | null;
  averageDaysByStage: { stage: JobCrmStage; days: number | null; completedSamples: number }[];
  bySource: { source: string; applications: number; responses: number }[];
  applicationsOverTime: { month: string; applications: number }[];
};

export function getJobCrmStatistics(workspace: JobCrmWorkspace, _now = new Date()): JobCrmStatistics {
  const nonArchived = workspace.applications.filter(app => app.stageId !== "archived");
  const applied = nonArchived.filter(app => Boolean(app.appliedAt));
  const responses = new Set<JobCrmActivityType>(["email-received", "recruiter-screening", "interview", "offer", "rejection"]);
  const relatedActivities = workspace.activities.filter(activity => activity.applicationId);
  const responseStages = ["recruiter-screening", "interviewing", "final-interview", "offer-received", "accepted", "rejected"];
  const hadResponse = (app: JobCrmApplication) => app.stageHistory.some(item => responseStages.includes(item.stageId)) || relatedActivities.some(item => item.applicationId === app.id && responses.has(item.type));
  const interviewedApps = applied.filter(app => app.stageHistory.some(item => ["interviewing", "final-interview", "offer-received", "accepted"].includes(item.stageId)) || relatedActivities.some(item => item.applicationId === app.id && item.type === "interview"));
  const offerApps = applied.filter(app => app.stageHistory.some(item => ["offer-received", "accepted"].includes(item.stageId)) || relatedActivities.some(item => item.applicationId === app.id && item.type === "offer"));
  const responseTimes = applied.flatMap(app => {
    const start = Date.parse(app.appliedAt!);
    const activityTimes = relatedActivities.filter(item => item.applicationId === app.id && responses.has(item.type)).map(item => Date.parse(item.occurredAt));
    const stageTimes = app.stageHistory.filter(item => responseStages.includes(item.stageId)).map(item => Date.parse(item.enteredAt));
    const first = [...activityTimes, ...stageTimes].filter(time => time >= start).sort((a,b) => a-b)[0];
    return Number.isFinite(first) ? [(first - start) / 86400000] : [];
  });
  const daysByStage = workspace.stages.filter(stage => stage.id !== "archived").map(stage => {
    const durations = workspace.applications.flatMap(app => app.stageHistory.flatMap(entry => {
      if (entry.stageId !== stage.id || !entry.exitedAt) return [];
      const value = (Date.parse(entry.exitedAt) - Date.parse(entry.enteredAt)) / 86400000;
      return Number.isFinite(value) && value >= 0 ? [value] : [];
    }));
    return { stage, days: durations.length ? durations.reduce((sum,value) => sum + value, 0) / durations.length : null, completedSamples: durations.length };
  });
  const bySource = new Map<string, { applications: number; responses: number }>();
  for (const app of applied) {
    const source = app.applicationSource || "Not specified", bucket = bySource.get(source) ?? { applications: 0, responses: 0 };
    bucket.applications++; if (hadResponse(app)) bucket.responses++; bySource.set(source, bucket);
  }
  const monthly = new Map<string, number>();
  for (const app of applied) { const date = app.appliedAt?.slice(0, 7); if (date) monthly.set(date, (monthly.get(date) ?? 0) + 1); }
  return {
    total: nonArchived.length, active: nonArchived.filter(app => workspace.stages.find(stage => stage.id === app.stageId)?.kind === "open").length,
    byStage: workspace.stages.filter(stage => stage.id !== "archived").map(stage => ({ stage, count: nonArchived.filter(app => app.stageId === stage.id).length })),
    appliedDenominator: applied.length, responded: applied.filter(hadResponse).length, responseRate: applied.length ? applied.filter(hadResponse).length / applied.length : null,
    interviewed: interviewedApps.length, interviewRate: applied.length ? interviewedApps.length / applied.length : null,
    offers: offerApps.length, offerRate: applied.length ? offerApps.length / applied.length : null,
    averageResponseDays: responseTimes.length ? responseTimes.reduce((sum,value) => sum + value, 0) / responseTimes.length : null,
    averageDaysByStage: daysByStage, bySource: [...bySource].map(([source, value]) => ({ source, ...value })),
    applicationsOverTime: [...monthly].sort(([a],[b]) => a.localeCompare(b)).map(([month, applications]) => ({ month, applications })),
  };
}

export function searchJobCrmApplications(workspace: JobCrmWorkspace, query: string): JobCrmApplication[] {
  const needle = normalized(query); if (!needle) return workspace.applications;
  return workspace.applications.filter(app => {
    const company = workspace.companies.find(item => item.id === app.companyId);
    return [app.position, app.description, app.location, app.applicationSource, app.notes, company?.name].some(value => normalized(value ?? "").includes(needle));
  });
}

export function listUpcomingJobCrmActivities(workspace: JobCrmWorkspace, _now = new Date()): JobCrmActivity[] {
  return workspace.activities.filter(item => item.dueAt && !item.completedAt).sort((a,b) => a.dueAt!.localeCompare(b.dueAt!));
}
