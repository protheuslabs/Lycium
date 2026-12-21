import type { ConsoleEntry, SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type ExecutionState = "building" | "ready" | "running" | "stopped" | "failed";
export interface CodeStudioExecution {
  id: string;
  projectId: string;
  runtime: "browser-preview";
  entryPoint: string;
  arguments: string[];
  cwd: "/";
  environment: "opaque-origin iframe";
  startedAt: number;
  endedAt?: number;
  state: ExecutionState;
  output: ConsoleEntry[];
  limits: { durationMs: number; sourceBytes: number; outputEntries: number };
  reason?: string;
  error?: string;
}

/** One live preview per Studio. Stopping the preview must also unmount its iframe. */
export class CodeStudioExecutionHistory {
  private records: CodeStudioExecution[] = [];
  private activeId?: string;
  private readonly durationMs: number;
  private readonly sourceBytes: number;
  private readonly now: () => number;
  constructor(durationMs: number, sourceBytes: number, now = Date.now) {
    this.durationMs = durationMs;
    this.sourceBytes = sourceBytes;
    this.now = now;
  }
  start(project: SandboxProject): string {
    this.stop("superseded");
    const id = crypto.randomUUID();
    this.activeId = id;
    this.records.unshift({ id, projectId: project.id, runtime: "browser-preview", entryPoint: project.entryFile ?? "index.html",
      arguments: [], cwd: "/", environment: "opaque-origin iframe", startedAt: this.now(), state: "building", output: [],
      limits: { durationMs: this.durationMs, sourceBytes: this.sourceBytes, outputEntries: 100 } });
    this.records = this.records.slice(0, 20);
    return id;
  }
  transition(id: string, state: "ready" | "running" | "failed", error?: string): void {
    if (id !== this.activeId) return;
    const record = this.records.find(item => item.id === id);
    if (!record) return;
    if (state === "ready" && record.state !== "building") return;
    if (state === "running" && record.state !== "ready") return;
    record.state = state;
    if (state === "failed") {
      record.error = error;
      record.endedAt = this.now();
      record.reason = "build failed";
      this.activeId = undefined;
    }
  }
  append(entry: ConsoleEntry): void {
    const record = this.records.find(item => item.id === this.activeId);
    if (record) record.output = [...record.output.slice(-99), { ...entry, text: String(entry.text).slice(0, 16000) }];
  }
  remainingMs(id: string): number {
    const record = this.records.find(item => item.id === id && item.id === this.activeId);
    return record ? Math.max(0, record.startedAt + record.limits.durationMs - this.now()) : 0;
  }
  stop(reason: string): void {
    const record = this.records.find(item => item.id === this.activeId);
    if (record) { record.state = "stopped"; record.endedAt = this.now(); record.reason = reason; }
    this.activeId = undefined;
  }
  list(): CodeStudioExecution[] { return structuredClone(this.records); }
}
