export type StudioOperationState = "running" | "complete" | "failed" | "cancelled";
export interface StudioOperationRecord { id: string; projectId: string; name: string; state: StudioOperationState; startedAt: number; endedAt?: number }

/** Tracks cancellable operations without retaining their sensitive inputs or outputs. */
export class StudioOperations {
  private records: StudioOperationRecord[] = [];
  private controllers = new Map<string, AbortController>();
  start(projectId: string, name: string) {
    if (this.controllers.size >= 20) throw new Error("Too many active operations.");
    const id = crypto.randomUUID();
    const controller = new AbortController();
    this.controllers.set(id, controller);
    this.records.unshift({ id, projectId, name, state: "running", startedAt: Date.now() });
    this.records = this.records.filter((record, index) => index < 100 || record.state === "running");
    return { id, signal: controller.signal };
  }
  async run<T>(projectId: string, name: string, task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const operation = this.start(projectId, name);
    try {
      const result = await task(operation.signal);
      if (operation.signal.aborted) throw new DOMException("Operation cancelled.", "AbortError");
      this.finish(operation.id, "complete");
      return result;
    } catch (error) {
      this.finish(operation.id, operation.signal.aborted ? "cancelled" : "failed");
      if (operation.signal.aborted) throw new DOMException("Operation cancelled.", "AbortError");
      throw error;
    }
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
    // Keep the slot occupied until the task actually settles. Some compilers
    // cannot be interrupted and must still count against the concurrency cap.
    controller.abort();
    record.state = "cancelled";
    record.endedAt = Date.now();
  }
  list(projectId: string) { return structuredClone(this.records.filter(item => item.projectId === projectId)); }
}
