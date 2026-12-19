export type StudioOperationState = "running" | "complete" | "failed" | "cancelled";
export interface StudioOperationRecord { id: string; projectId: string; name: string; state: StudioOperationState; startedAt: number; endedAt?: number }

/** Tracks cancellable operations without retaining their sensitive inputs or outputs. */
export class StudioOperations {
  private records: StudioOperationRecord[] = [];
  private controllers = new Map<string, AbortController>();
  start(projectId: string, name: string) {
    const id = crypto.randomUUID();
    const controller = new AbortController();
    this.controllers.set(id, controller);
    this.records.unshift({ id, projectId, name, state: "running", startedAt: Date.now() });
    this.records = this.records.slice(0, 100);
    return { id, signal: controller.signal };
  }
  finish(id: string, state: Exclude<StudioOperationState, "running">) {
    const record = this.records.find(item => item.id === id);
    if (record?.state === "running") { record.state = state; record.endedAt = Date.now(); }
    this.controllers.delete(id);
  }
  cancel(projectId: string, id: string) {
    const record = this.records.find(item => item.id === id && item.projectId === projectId);
    const controller = this.controllers.get(id);
    if (!record || record.state !== "running" || !controller) throw new Error("Active operation not found.");
    controller.abort(); this.finish(id, "cancelled");
  }
  list(projectId: string) { return structuredClone(this.records.filter(item => item.projectId === projectId)); }
}
