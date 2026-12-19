import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { compileSandboxProject } from "../components/Utilities/codePlaygroundCompiler";
import { inspectStudioDependencies } from "./codeStudioDependencies";

export async function buildStudioProject(project: SandboxProject) {
  const started = performance.now();
  const buildId = crypto.randomUUID();
  const bytes = new TextEncoder().encode(JSON.stringify(project));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const inputRevision = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const dependencies = inspectStudioDependencies(project);
  const common = { buildId, inputRevision, dependencies, runtime: "browser" as const };
  try {
    const compiled = await compileSandboxProject(project);
    return { ...common, status: "complete" as const, durationMs: Math.round(performance.now() - started),
      diagnostics: [] as string[], generatedFiles: compiled.files.map(({ name, content }) => ({ name, content })),
      sourceMapBase64: compiled.sourceMapBase64 };
  } catch (error) {
    return { ...common, status: "failed" as const, durationMs: Math.round(performance.now() - started),
      diagnostics: [error instanceof Error ? error.message : String(error)], generatedFiles: [] };
  }
}
