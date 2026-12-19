import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { compileSandboxProject } from "../components/Utilities/codePlaygroundCompiler";
import { inspectStudioDependencies } from "./codeStudioDependencies";
import { waitForStudioTask } from "./codeStudioAbort";

export type StudioBuildDiagnostic = { message: string; file?: string; line?: number; column?: number; length?: number };

/** Preserve compiler locations without trusting arbitrary thrown values. */
export function studioBuildDiagnostics(error: unknown): StudioBuildDiagnostic[] {
  const messages = error && typeof error === "object" && "errors" in error ? error.errors : undefined;
  if (Array.isArray(messages)) {
    const diagnostics = messages.slice(0, 100).flatMap(item => {
      if (!item || typeof item.text !== "string") return [];
      const location = item.location;
      return [{ message: item.text, ...(location && typeof location.file === "string" ? {
        file: location.file, line: location.line, column: typeof location.column === "number" ? location.column + 1 : undefined,
        length: location.length,
      } : {}) }];
    });
    if (diagnostics.length) return diagnostics;
  }
  return [{ message: error instanceof Error ? error.message : String(error) }];
}

export async function buildStudioProject(project: SandboxProject, entry?: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const started = performance.now();
  const buildId = crypto.randomUUID();
  const bytes = new TextEncoder().encode(JSON.stringify([project, entry]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const inputRevision = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const dependencies = inspectStudioDependencies(project);
  const common = { buildId, inputRevision, dependencies, runtime: "browser" as const };
  try {
    const compiled = await waitForStudioTask(compileSandboxProject(project, entry, signal), signal);
    signal?.throwIfAborted();
    return { ...common, status: "complete" as const, durationMs: Math.round(performance.now() - started),
      diagnostics: [] as string[], structuredDiagnostics: [] as StudioBuildDiagnostic[], generatedFiles: compiled.files.map(({ name, content }) => ({ name, content })),
      sourceMapBase64: compiled.sourceMapBase64, dependencyGraph: compiled.buildGraph ?? { inputs: [], outputs: [] } };
  } catch (error) {
    signal?.throwIfAborted();
    return { ...common, status: "failed" as const, durationMs: Math.round(performance.now() - started),
      diagnostics: [error instanceof Error ? error.message : String(error)], structuredDiagnostics: studioBuildDiagnostics(error), generatedFiles: [], dependencyGraph: { inputs: [], outputs: [] } };
  }
}

/** Build explicit entries independently so one failure does not hide other results. */
export async function buildStudioEntries(project: SandboxProject, entries: string[], signal?: AbortSignal) {
  if (!entries.length || entries.length > 12 || new Set(entries).size !== entries.length) throw new Error("Select 1-12 distinct entries.");
  const results = [];
  for (const entry of entries) {
    signal?.throwIfAborted();
    results.push({ entry, ...await buildStudioProject(project, entry, signal) });
  }
  return results;
}
