import { JobCrmError, parseJobCrmWorkspace, type JobCrmWorkspace } from "./jobApplicationCrmModel";

const collections = ["applications", "companies", "contacts", "activities", "notes", "documents", "stages"] as const;
type Collection = typeof collections[number];
type Match = { id: string; local?: string; backup?: string; state: "local-only" | "backup-only" | "changed" };
export type JobCrmBackupReview = { exportedAt?: string; workspace: JobCrmWorkspace };

/** Read a portable snapshot without writing to storage. File contents are validated again by restore. */
export function readJobCrmBackupReview(text: string): JobCrmBackupReview {
  const input: unknown = JSON.parse(text);
  if (!input || typeof input !== "object" || (input as Record<string, unknown>).format !== "lycium-job-application-crm") throw new JobCrmError("IMPORT", "This file is not a Lycium Job CRM backup.");
  const backup = input as Record<string, unknown>;
  const candidate = backup.workspace;
  if (!candidate || typeof candidate !== "object") throw new JobCrmError("IMPORT", "The backup is missing its workspace.");
  const record = candidate as Record<string, unknown>;
  const legacy = Array.isArray(candidate) || ((record.schemaVersion === undefined || record.schemaVersion === 1) && Array.isArray(record.apps));
  if (!legacy && !collections.every(key => Array.isArray(record[key]))) throw new JobCrmError("IMPORT", "The backup is missing one or more record collections.");
  const workspace = parseJobCrmWorkspace(candidate);
  return { workspace, exportedAt: typeof backup.exportedAt === "string" && Number.isFinite(Date.parse(backup.exportedAt)) ? backup.exportedAt : undefined };
}

function normalized(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalized);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, normalized(item)]));
  return value;
}
function same(a: unknown, b: unknown) { return JSON.stringify(normalized(a)) === JSON.stringify(normalized(b)); }
function applicationLabel(workspace: JobCrmWorkspace, id: string) {
  const app = workspace.applications.find(item => item.id === id);
  if (!app) return undefined;
  const company = workspace.companies.find(item => item.id === app.companyId)?.name ?? "Unknown company";
  const stage = workspace.stages.find(item => item.id === app.stageId)?.name ?? app.stageId;
  return `${company} · ${app.position} · ${stage}`;
}

/** Match exact persistent IDs only. Different IDs are never silently treated as identical roles. */
export function compareJobCrmBackups(local: JobCrmWorkspace, backup: JobCrmWorkspace) {
  const applicationChanges: Match[] = [];
  const rows = collections.map((collection: Collection) => {
    const left = new Map<string, unknown>(local[collection].map(item => [item.id, item]));
    const right = new Map<string, unknown>(backup[collection].map(item => [item.id, item]));
    let localOnly = 0, backupOnly = 0, changed = 0;
    for (const id of new Set([...left.keys(), ...right.keys()])) {
      const state = !right.has(id) ? "local-only" : !left.has(id) ? "backup-only" : !same(left.get(id), right.get(id)) ? "changed" : null;
      if (!state) continue;
      if (state === "local-only") localOnly++;
      else if (state === "backup-only") backupOnly++;
      else changed++;
      if (collection === "applications") applicationChanges.push({ id, state, local: applicationLabel(local, id), backup: applicationLabel(backup, id) });
    }
    return { collection, localCount: left.size, backupCount: right.size, localOnly, backupOnly, changed };
  });
  return { rows, applicationChanges };
}
