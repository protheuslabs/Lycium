import type { StudioTestResult } from "../components/Utilities/codeStudioTests";

/** Retain bounded, validated progress even if a worker never finishes. */
export class StudioTestProgressBuffer {
  private results = new Map<string, StudioTestResult>();
  accept(value: unknown): void {
    if (!value || typeof value !== "object") return;
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !item.id.length || item.id.length > 500 ||
      typeof item.name !== "string" || item.name.length > 200 || typeof item.passed !== "boolean" ||
      (item.error !== undefined && (typeof item.error !== "string" || item.error.length > 8000)) ||
      (item.durationMs !== undefined && (typeof item.durationMs !== "number" || !Number.isFinite(item.durationMs) || item.durationMs < 0))) return;
    if (this.results.has(item.id) || this.results.size >= 1000) return;
    this.results.set(item.id, { id: item.id, name: item.name, passed: item.passed,
      ...(typeof item.error === "string" ? { error: item.error } : {}),
      ...(typeof item.durationMs === "number" ? { durationMs: item.durationMs } : {}) });
  }
  timeout(map: (result: StudioTestResult) => StudioTestResult): StudioTestResult[] {
    if (!this.results.size) return [];
    return [...this.results.values()].map(map).concat({
      name: "Test run timeout", passed: false, error: "Remaining tests exceeded the time limit.",
    });
  }
}
