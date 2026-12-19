import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { inspectStudioDependencies } from "./codeStudioDependencies";
import { createProjectDirectory, projectPath, removeProjectPath, transferProjectPath, writeProjectText } from "./codeStudioFilesystem";
import { StudioOperations } from "./codeStudioOperations";
import { StudioWatch } from "./codeStudioWatch";
import { discoverStudioTests } from "./codeStudioTestDiscovery";
import { inspectStudioRuntimeEnvironment } from "./codeStudioRuntimeEnvironment";
import type { StudioLanguageQuery } from "../components/Utilities/codeStudioTypeScriptService";

export const AGENT_PERMISSIONS = ["read", "write", "delete", "execute", "network", "dependencies", "export"] as const;
export type AgentPermission = typeof AGENT_PERMISSIONS[number];
export const AGENT_OPERATIONS = {
  runtimeEnvironment: { permissions: ["read"], input: "{}", output: "Observed browser prerequisites and runtime availability" },
  languageQuery: { permissions: ["read"], input: "{ path: string, offset: number, kind: string }", output: "TypeScript symbol information and locations" },
  workspace: { permissions: ["read"], input: "{}", output: "project metadata and paths" },
  read: { permissions: ["read"], input: "{ path: string }", output: "file content" },
  search: { permissions: ["read"], input: "{ query: string }", output: "matching paths and line numbers" },
  diagnostics: { permissions: ["read"], input: "{}", output: "project diagnostics" },
  dependencies: { permissions: ["read"], input: "{}", output: "declared packages" },
  configureDependencies: { permissions: ["dependencies", "write"], input: "{ packages: string[] }", output: "updated packages" },
  resolveDependencies: { permissions: ["dependencies", "write", "network"], input: "{}", output: "resolved direct browser package lock" },
  validateDependencyLock: { permissions: ["read"], input: "{}", output: "validated saved browser lock" },
  auditDependencyLock: { permissions: ["read", "network"], input: "{}", output: "registry metadata audit; not CDN byte verification" },
  changes: { permissions: ["read"], input: "{}", output: "changes relative to a supplied workspace baseline" },
  watch: { permissions: ["read"], input: "{ revision: number }", output: "bounded session change journal" },
  gitStatus: { permissions: ["read"], input: "{}", output: "local Git status and branch" },
  gitHistory: { permissions: ["read"], input: "{}", output: "bounded local commit history" },
  gitDiff: { permissions: ["read"], input: "{ path: string }", output: "text difference against HEAD" },
  gitStage: { permissions: ["write"], input: "{ paths: string[] }", output: "staged paths" },
  gitCommit: { permissions: ["write"], input: "{ message: string, name: string, email: string }", output: "commit object id" },
  gitBranches: { permissions: ["read"], input: "{}", output: "local branch names" },
  gitBranch: { permissions: ["write"], input: "{ ref: string }", output: "created branch" },
  gitUnstage: { permissions: ["write"], input: "{ paths: string[] }", output: "unstaged paths" },
  gitCheckout: { permissions: ["write"], input: "{ ref: string }", output: "checked out branch" },
  gitPlanMerge: { permissions: ["read", "write"], input: "{ ref: string }", output: "non-mutating merge conflict plan" },
  gitMerge: { permissions: ["read", "write", "delete"], input: "{ ref: string, name: string, email: string }", output: "local merge commit result" },
  gitResolveMerge: { permissions: ["read", "write", "delete"], input: "{ ref: string, name: string, email: string, oursOid: string, theirsOid: string, resolutions: string }", output: "resolved local merge commit result" },
  operations: { permissions: ["read"], input: "{}", output: "operation receipts" },
  cancelOperation: { permissions: ["execute"], input: "{ id: string }", output: "cancellation receipt" },
  build: { permissions: ["execute", "network"], input: "{}", output: "structured browser build result" },
  buildEntries: { permissions: ["execute", "network"], input: "{ entries: string[] }", output: "per-entry build results" },
  exportSource: { permissions: ["read", "export"], input: "{}", output: "base64 source ZIP" },
  exportBuild: { permissions: ["read", "export", "execute", "network"], input: "{}", output: "base64 portable build ZIP" },
  write: { permissions: ["write"], input: "{ path: string, content: string }", output: "updated path" },
  mkdir: { permissions: ["write"], input: "{ path: string }", output: "created path" },
  move: { permissions: ["write", "delete"], input: "{ path: string, destination: string }", output: "moved path and repaired local references" },
  copy: { permissions: ["write"], input: "{ path: string, destination: string }", output: "copied path" },
  delete: { permissions: ["delete"], input: "{ path: string, recursive?: boolean }", output: "removed path" },
  run: { permissions: ["execute", "network"], input: "{}", output: "started" },
  test: { permissions: ["execute"], input: "{ path: string, id?: string }", output: "structured test results" },
  discoverTests: { permissions: ["read"], input: "{}", output: "test file paths" },
  testReport: { permissions: ["execute"], input: "{ path: string }", output: "versioned test report" },
  debugInspect: { permissions: ["read", "execute"], input: "{ path: string, line: number }", output: "isolated JavaScript breakpoint result" },
  pythonRun: { permissions: ["execute", "network"], input: "{ path: string }", output: "Python execution result" },
  pythonTest: { permissions: ["execute", "network"], input: "{ path: string }", output: "Python unittest result" },
  stop: { permissions: ["execute"], input: "{}", output: "stopped" },
  executions: { permissions: ["read"], input: "{}", output: "bounded execution records" },
  snapshot: { permissions: ["write"], input: "{}", output: "snapshot saved" },
  snapshots: { permissions: ["read"], input: "{}", output: "snapshot metadata" },
  restore: { permissions: ["write"], input: "{ id: string }", output: "restored snapshot" },
} as const satisfies Record<string, { permissions: readonly AgentPermission[]; input: string; output: string }>;
const stringField = { type: "string", maxLength: 4096 } as const;
const inputFields: Record<keyof typeof AGENT_OPERATIONS, Record<string, { type: string; maxLength?: number }>> = {
  runtimeEnvironment: {},
  languageQuery: { path: stringField, offset: { type: "number" }, kind: stringField },
  operations: {}, cancelOperation: { id: stringField }, exportSource: {}, exportBuild: {}, watch: { revision: { type: "number" } },
  gitStatus: {}, gitHistory: {}, gitDiff: { path: stringField }, gitStage: { paths: { type: "array" } }, gitCommit: { message: stringField, name: stringField, email: stringField },
  gitBranches: {}, gitBranch: { ref: stringField }, gitUnstage: { paths: { type: "array" } },
  gitCheckout: { ref: stringField }, gitPlanMerge: { ref: stringField }, gitMerge: { ref: stringField, name: stringField, email: stringField },
  gitResolveMerge: { ref: stringField, name: stringField, email: stringField, oursOid: stringField, theirsOid: stringField, resolutions: { type: "string", maxLength: 2097152 } },
  workspace: {}, read: { path: stringField }, search: { query: stringField }, dependencies: {}, configureDependencies: { packages: { type: "array" } }, resolveDependencies: {}, validateDependencyLock: {}, auditDependencyLock: {}, changes: {}, build: {}, buildEntries: { entries: { type: "array" } }, diagnostics: {},
  write: { path: stringField, content: { type: "string", maxLength: 2097152 } },
  mkdir: { path: stringField }, move: { path: stringField, destination: stringField }, copy: { path: stringField, destination: stringField }, delete: { path: stringField, recursive: { type: "boolean" } },
  run: {}, discoverTests: {}, test: { path: stringField, id: stringField }, testReport: { path: stringField }, debugInspect: { path: stringField, line: { type: "number" } }, pythonRun: { path: stringField }, pythonTest: { path: stringField }, stop: {}, executions: {}, snapshot: {}, snapshots: {}, restore: { id: stringField },
};
const outputTypes: Record<keyof typeof AGENT_OPERATIONS, object> = {
  runtimeEnvironment: { type: "object", required: ["crossOriginIsolated", "isolationPrerequisitesMet", "nodeRuntimeAvailable", "blockers"] },
  languageQuery: { type: "object" },
  operations: { type: "array" }, cancelOperation: { type: "object", required: ["cancelled"] },
  watch: { type: "object", required: ["revision", "reset", "events"] },
  exportSource: { type: "object", required: ["encoding", "mediaType", "data"] }, exportBuild: { type: "object", required: ["encoding", "mediaType", "data"] },
  gitStatus: { type: "object", required: ["branch", "rows"] }, gitHistory: { type: "array" }, gitDiff: { type: "object", required: ["path", "before", "after"] }, gitStage: { type: "object", required: ["paths"] }, gitCommit: { type: "object", required: ["oid"] },
  gitBranches: { type: "array", items: { type: "string" } }, gitBranch: { type: "object", required: ["ref"] }, gitUnstage: { type: "object", required: ["paths"] },
  gitCheckout: { type: "object", required: ["ref"] }, gitPlanMerge: { type: "object", required: ["ours", "theirs", "oursOid", "theirsOid", "conflicts"] },
  gitMerge: { type: "object", required: ["alreadyMerged"] },
  gitResolveMerge: { type: "object", required: ["resolved"] },
  workspace: { type: "object", required: ["id", "name", "files", "folders"] },
  read: { type: "object", required: ["path", "content"] },
  search: { type: "array", items: { type: "object", required: ["path", "line"] } },
  dependencies: { type: "object", required: ["packages", "errors"] }, diagnostics: { type: "array" },
  configureDependencies: { type: "object", required: ["packages"] }, changes: { type: "array" },
  resolveDependencies: { type: "object" },
  validateDependencyLock: { type: "object" },
  auditDependencyLock: { type: "object", required: ["packages", "metadataOnly"] },
  build: { type: "object", required: ["buildId", "inputRevision", "status", "durationMs", "diagnostics", "generatedFiles"] },
  buildEntries: { type: "array" },
  write: { type: "object", required: ["path"] }, mkdir: { type: "object", required: ["path"] },
  move: { type: "object", required: ["path", "destination"] }, copy: { type: "object", required: ["path", "destination"] },
  delete: { type: "object", required: ["path"] }, run: { type: "object", required: ["started"] },
  discoverTests: { type: "array", items: { type: "object", required: ["path", "fileId"] } },
  test: { type: "array", items: { type: "object", required: ["name", "passed"] } },
  testReport: { type: "object", required: ["schemaVersion", "projectId", "startedAt", "finishedAt", "passed", "failed", "skipped", "results"] },
  debugInspect: { type: "object", required: ["state"] },
  pythonRun: { type: "object", required: ["stdout", "stderr", "error", "artifacts"] },
  pythonTest: { type: "object", required: ["stdout", "stderr", "error", "artifacts"] },
  stop: { type: "object", required: ["stopped"] }, executions: { type: "array" },
  snapshot: { type: "object", required: ["saved"] }, snapshots: { type: "array" },
  restore: { type: "object", required: ["restored"] },
};
export const CODE_STUDIO_AGENT_MANIFEST = Object.fromEntries(
  (Object.keys(AGENT_OPERATIONS) as (keyof typeof AGENT_OPERATIONS)[]).map(op => [op, {
    ...AGENT_OPERATIONS[op],
    inputSchema: { type: "object", properties: Object.fromEntries(Object.entries(inputFields[op]).map(([key, field]) =>
      [key, field.type === "array" ? { type: "array", items: { ...stringField, minLength: 1 }, minItems: op === "configureDependencies" ? 0 : 1, maxItems: op === "buildEntries" ? 12 : op === "gitStage" || op === "gitUnstage" ? 100 : 50 } : field])), additionalProperties: false,
      required: Object.keys(inputFields[op]).filter(key => key !== "recursive" && !(op === "test" && key === "id")) },
    outputSchema: outputTypes[op],
  }]),
) as unknown as Record<keyof typeof AGENT_OPERATIONS, { permissions: readonly AgentPermission[]; input: string; output: string; inputSchema: object; outputSchema: object }>;
export type AgentOperation = keyof typeof AGENT_OPERATIONS;
export type AgentReply = { ok: true; value: unknown } | { ok: false; error: { code: string; message: string } };
export interface AgentActivity { time: number; operation: string; outcome: "allowed" | "denied" | "error" }

export interface AgentEnvironment {
  git?(operation: "gitStatus" | "gitHistory" | "gitDiff" | "gitStage" | "gitCommit" | "gitBranches" | "gitBranch" | "gitUnstage" | "gitCheckout" | "gitPlanMerge" | "gitMerge" | "gitResolveMerge", args: Record<string, unknown>): Promise<unknown>;
  project(): SandboxProject;
  update(project: SandboxProject): void;
  run(): void;
  stop(): void;
  test?(path: string, id?: string, signal?: AbortSignal): Promise<unknown>;
  python?(path: string, test: boolean, signal: AbortSignal): Promise<unknown>;
  diagnostics?(): Promise<unknown>;
  language?(path: string, offset: number, kind: StudioLanguageQuery): Promise<unknown>;
  debug?(path: string, line: number, signal: AbortSignal): Promise<unknown>;
  executions(): unknown;
  snapshot(): Promise<unknown>;
  snapshots(): Promise<unknown>;
  restore(id: string): Promise<unknown>;
  baseline?(): SandboxProject;
}

/** Session-scoped grants are set by the workbench UI and never exposed on the agent API. */
export class CodeStudioAgent {
  private operations = new StudioOperations();
  private watch = new StudioWatch();
  private grants = new Set<AgentPermission>();
  private projectId = "";
  private activity: AgentActivity[] = [];
  observeProject(project: SandboxProject): void { this.watch.observe(project); }
  setPermission(projectId: string, permission: AgentPermission, enabled: boolean): void {
    if (this.projectId !== projectId) { this.grants.clear(); this.projectId = projectId; }
    if (enabled) this.grants.add(permission); else this.grants.delete(permission);
  }
  permissions(projectId: string): AgentPermission[] { return this.projectId === projectId ? [...this.grants] : []; }
  history(): AgentActivity[] { return structuredClone(this.activity); }
  authorize(projectId: string, permissions: readonly AgentPermission[]): boolean {
    return permissions.every(permission => this.permissions(projectId).includes(permission));
  }
  private record(operation: string, outcome: AgentActivity["outcome"]): void {
    this.activity = [{ time: Date.now(), operation, outcome }, ...this.activity].slice(0, 100);
  }
  async invoke(operation: string, input: unknown, environment: AgentEnvironment): Promise<AgentReply> {
    if (typeof operation !== "string") return { ok: false, error: { code: "UNKNOWN_OPERATION", message: "Operation must be a string." } };
    if (!Object.hasOwn(AGENT_OPERATIONS, operation)) {
      this.record(operation.slice(0, 80), "error");
      return { ok: false, error: { code: "UNKNOWN_OPERATION", message: "Unknown operation." } };
    }
    const op = operation as AgentOperation;
    const project = environment.project();
    if (!this.authorize(project.id, AGENT_OPERATIONS[op].permissions)) {
      this.record(op, "denied");
      return { ok: false, error: { code: "PERMISSION_DENIED", message: "Grant the required permissions in Code Studio." } };
    }
    const stillAuthorized = () => environment.project().id === project.id && this.authorize(project.id, AGENT_OPERATIONS[op].permissions);
    const requireCurrentGrant = () => {
      if (!stillAuthorized()) throw new DOMException("Project access changed during the operation.", "NotAllowedError");
    };
    try {
      this.watch.observe(project);
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Input must be an object.");
      const args = input as Record<string, unknown>;
      const fields = inputFields[op];
      if (Object.keys(args).some(key => !Object.hasOwn(fields, key))) throw new Error("Unexpected input field.");
      for (const [key, field] of Object.entries(fields)) {
        if ((key === "recursive" || (op === "test" && key === "id")) && args[key] === undefined) continue;
        if (field.type === "array") {
          const values = args[key];
          const limit = op === "buildEntries" ? 12 : op === "gitStage" || op === "gitUnstage" ? 100 : 50;
          if (!Array.isArray(values) || values.length > limit || (op !== "configureDependencies" && !values.length)
            || values.some(value => typeof value !== "string" || !value.length || value.length > 4096)) throw new Error("Invalid " + key + ".");
          continue;
        }
        if (typeof args[key] !== field.type || (typeof args[key] === "string" && field.maxLength !== undefined && (args[key] as string).length > field.maxLength)) throw new Error("Invalid " + key + ".");
      }
      const string = (key: string, max = 4096) => {
        const value = args[key];
        if (typeof value !== "string" || !value.length || value.length > max) throw new Error("Invalid " + key + ".");
        return value;
      };
      let value: unknown;
      switch (op) {
        case "runtimeEnvironment": value = inspectStudioRuntimeEnvironment(); break;
        case "languageQuery": {
          const path = string("path"), offset = args.offset as number, kind = string("kind");
          const file = project.files.find(item => item.name === path && !item.content.startsWith("data:"));
          if (!file || !/\.[cm]?[jt]sx?$/i.test(path) || !Number.isSafeInteger(offset) || offset < 0 || offset > file.content.length
            || !["hover", "references", "symbols", "signature", "completion"].includes(kind)) throw new Error("Invalid language query.");
          if (!environment.language) throw new Error("Language service unavailable.");
          value = await environment.language(path, offset, kind as StudioLanguageQuery); break;
        }
        case "operations": value = this.operations.list(project.id); break;
        case "watch": value = this.watch.since(project.id, args.revision as number); break;
        case "exportSource": case "exportBuild": {
          value = await this.operations.run(project.id, op, async signal => {
            const { studioArchive, studioArchiveBase64, studioBuildArchive } = await import("./codeStudioExport");
            signal.throwIfAborted();
            const bytes = op === "exportSource" ? studioArchive(project.files, project.folders) : await studioBuildArchive(project, signal);
            return { encoding: "base64", mediaType: "application/zip", data: studioArchiveBase64(bytes) };
          }); break;
        }
        case "cancelOperation": { const id = string("id"); this.operations.cancel(project.id, id); value = { cancelled: id }; break; }
        case "gitStatus": case "gitHistory": case "gitDiff": case "gitStage": case "gitCommit": case "gitBranches": case "gitBranch": case "gitUnstage": case "gitCheckout": case "gitPlanMerge": case "gitMerge": case "gitResolveMerge": {
          if (!environment.git) throw new Error("Local Git is unavailable.");
          if (op === "gitStage" && (!Array.isArray(args.paths) || !args.paths.length || args.paths.length > 100 || args.paths.some(path => typeof path !== "string" || !path.length || path.length > 4096))) throw new Error("Invalid Git paths.");
          if (op === "gitDiff") { const path = projectPath(string("path")).slice(1); if (!path || path.split("/").includes(".git")) throw new Error("Invalid Git path."); }
          if (op === "gitCommit") { string("message"); string("name"); if (!string("email").includes("@")) throw new Error("Invalid author email."); }
          if (op === "gitMerge" || op === "gitResolveMerge") { string("name"); if (!string("email").includes("@")) throw new Error("Invalid author email."); }
          if (op === "gitResolveMerge") {
            string("oursOid"); string("theirsOid");
            const resolutions: unknown = JSON.parse(args.resolutions as string);
            if (!Array.isArray(resolutions) || !resolutions.length || resolutions.length > 100 || resolutions.some(item =>
              !item || typeof item.path !== "string" || typeof item.content !== "string" || !item.path.length || item.path.length > 4096 ||
              projectPath(item.path).split("/").some(part => part.toLowerCase() === ".git"))) throw new Error("Invalid merge resolutions.");
          }
          if (op === "gitBranch" || op === "gitCheckout" || op === "gitPlanMerge" || op === "gitMerge" || op === "gitResolveMerge") {
            const ref = string("ref", 200);
            if (!/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(ref) || ref.includes("..") || ref.includes("//") || ref.endsWith("/") || ref.endsWith(".lock")) throw new Error("Invalid branch name.");
          }
          if (op === "gitStage" || op === "gitUnstage") {
            for (const raw of args.paths as string[]) {
              const path = projectPath(raw).slice(1);
              if (!path || path.split("/").some(part => part.toLowerCase() === ".git")) throw new Error("Invalid Git path.");
            }
          }
          value = await environment.git(op, args); break;
        }
        case "workspace": value = { id: project.id, name: project.name, files: project.files.map(file => file.name), folders: project.folders ?? [], entryFile: project.entryFile }; break;
        case "read": {
          const path = projectPath(string("path")).slice(1);
          const file = project.files.find(item => item.name === path);
          if (!file) throw new Error("File does not exist.");
          value = { path, content: file.content }; break;
        }
        case "search": {
          const query = string("query");
          value = project.files.filter(file => !file.content.startsWith("data:")).flatMap(file =>
            file.content.split("\n").flatMap((line, index) => line.includes(query) ? [{ path: file.name, line: index + 1 }] : [])).slice(0, 1000);
          break;
        }
        case "move": case "copy": {
          const path = projectPath(string("path")).slice(1);
          const destination = projectPath(string("destination")).slice(1);
          environment.update(transferProjectPath(project, path, destination, op));
          value = { path: destination, destination }; break;
        }
        case "dependencies": value = inspectStudioDependencies(project); break;
        case "configureDependencies": {
          const packages = args.packages;
          if (!Array.isArray(packages) || packages.length > 50 || packages.some(pkg => typeof pkg !== "string" || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+(?:@[a-z0-9.^~*+_-]+)?$/i.test(pkg))) throw new Error("Invalid browser package declarations.");
          const next = { ...project, packages: [...new Set(packages as string[])], browserPackageLock: undefined, browserTypeFiles: undefined };
          const report = inspectStudioDependencies(next);
          if (report.errors.length) throw new Error(report.errors.join(" "));
          environment.update(next); value = { packages: next.packages }; break;
        }
        case "validateDependencyLock": {
          const { validateFrozenBrowserLock } = await import("./codeStudioBrowserPackages");
          value = validateFrozenBrowserLock(project); break;
        }
        case "auditDependencyLock": {
          value = await this.operations.run(project.id, op, async signal => {
            const { auditBrowserLock } = await import("./codeStudioBrowserPackages");
            return auditBrowserLock(project, AbortSignal.any([signal, AbortSignal.timeout(30000)]));
          }); break;
        }
        case "resolveDependencies": {
          value = await this.operations.run(project.id, op, async signal => {
          const { resolveBrowserPackages } = await import("./codeStudioBrowserPackages");
          const browserPackageLock = await resolveBrowserPackages(project, AbortSignal.any([signal, AbortSignal.timeout(30000)]));
          signal.throwIfAborted();
          requireCurrentGrant();
          const current = environment.project();
          if (JSON.stringify([current.packages, current.files.find(file => file.name === "package.json")?.content]) !== JSON.stringify([project.packages, project.files.find(file => file.name === "package.json")?.content])) throw new Error("Dependency declarations changed during resolution.");
          environment.update({ ...current, browserPackageLock, browserTypeFiles: undefined });
          return browserPackageLock;
          }); break;
        }
        case "changes": {
          const baseline = environment.baseline?.();
          if (!baseline || baseline.id !== project.id) throw new Error("Workspace baseline unavailable.");
          const before = new Map(baseline.files.map(file => [file.name, file.content]));
          const after = new Map(project.files.map(file => [file.name, file.content]));
          value = [...new Set([...before.keys(), ...after.keys()])].flatMap(path =>
            before.get(path) === after.get(path) ? [] : [{ path, kind: !before.has(path) ? "added" : !after.has(path) ? "deleted" : "modified" }]);
          break;
        }
        case "build": value = await this.operations.run(project.id, op, async signal => (await import("./codeStudioBuild")).buildStudioProject(project, undefined, signal)); break;
        case "buildEntries": {
          const entries = args.entries;
          if (!Array.isArray(entries) || entries.some(entry => typeof entry !== "string" || entry.length > 4096)) throw new Error("Invalid entries.");
          value = await this.operations.run(project.id, op, async signal => (await import("./codeStudioBuild")).buildStudioEntries(project, entries as string[], signal)); break;
        }
        case "diagnostics": { if (!environment.diagnostics) throw new Error("Diagnostics unavailable."); value = await environment.diagnostics(); break; }
        case "write": {
          const path = string("path"), content = args.content;
          if (typeof content !== "string" || new TextEncoder().encode(content).byteLength > 2 * 1024 * 1024) throw new Error("Invalid or oversized content.");
          environment.update(writeProjectText(project, path, content)); value = { path: projectPath(path).slice(1) }; break;
        }
        case "mkdir": { const path = string("path"); environment.update(createProjectDirectory(project, path, true)); value = { path: projectPath(path).slice(1) }; break; }
        case "delete": {
          const path = string("path");
          if (args.recursive !== undefined && typeof args.recursive !== "boolean") throw new Error("Invalid recursive flag.");
          environment.update(removeProjectPath(project, path, args.recursive === true)); value = { path }; break;
        }
        case "run": environment.run(); value = { started: true }; break;
        case "discoverTests": value = discoverStudioTests(project); break;
        case "test": {
          if (!environment.test) throw new Error("Test execution unavailable.");
          value = await this.operations.run(project.id, op, signal => environment.test!(string("path"), args.id === undefined ? undefined : string("id"), signal));
          break;
        }
        case "debugInspect": {
          if (!environment.debug) throw new Error("Debug execution unavailable.");
          const line = args.line as number;
          if (!Number.isSafeInteger(line) || line < 1 || line > 1000000) throw new Error("Invalid breakpoint line.");
          value = await this.operations.run(project.id, op, signal => environment.debug!(string("path"), line, signal));
          break;
        }
        case "pythonRun": case "pythonTest": {
          if (!environment.python) throw new Error("Python execution unavailable.");
          value = await this.operations.run(project.id, op, signal => environment.python!(string("path"), op === "pythonTest", signal));
          break;
        }
        case "testReport": {
          if (!environment.test) throw new Error("Test execution unavailable.");
          value = await this.operations.run(project.id, op, async signal => {
          const started = Date.now();
          const results = await environment.test!(string("path"), undefined, signal);
          if (!Array.isArray(results)) throw new Error("Invalid test results.");
          const { createStudioTestReport } = await import("../components/Utilities/codeStudioTests");
          return createStudioTestReport(project.id, results, started, Date.now());
          }); break;
        }
        case "stop": environment.stop(); value = { stopped: true }; break;
        case "executions": value = environment.executions(); break;
        case "snapshot": value = await environment.snapshot(); break;
        case "snapshots": value = await environment.snapshots(); break;
        case "restore": value = await environment.restore(string("id")); break;
      }
      requireCurrentGrant();
      this.record(op, "allowed");
      return { ok: true, value };
    } catch (error) {
      this.record(op, error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "error");
      return { ok: false, error: { code: error instanceof DOMException && error.name === "NotAllowedError" ? "PERMISSION_DENIED" : error instanceof DOMException && error.name === "AbortError" ? "OPERATION_CANCELLED" : "INVALID_OPERATION", message: error instanceof Error ? error.message : "Operation failed." } };
    }
  }
}
