import { z } from "zod";
import type { SandboxProject } from "./codePlaygroundHelpers";

/** Portable instructional artifact. Learner edits are separate from this initial state. */
export const codeStudioArtifactSchema = z.object({
  version: z.literal(2),
  artifactId: z.string().min(1).max(200),
  language: z.enum(["javascript", "typescript", "html", "css", "python", "multifile"]),
  runtime: z.enum(["browser", "pyodide"]),
  mode: z.enum(["static", "editable", "console", "split", "results", "sandbox", "playground"]),
  execution: z.object({ autoRun: z.boolean().default(false) }),
  persistence: z.object({ saveLearnerWork: z.boolean().default(false) }).optional(),
  permissions: z.object({ edit: z.boolean(), run: z.boolean(), handoff: z.boolean() }),
  controls: z.object({
    run: z.boolean().default(true), stop: z.boolean().default(true), reset: z.boolean().default(true),
    copySource: z.boolean().default(true), copyOutput: z.boolean().default(true),
    downloadSource: z.boolean().default(true), handoff: z.boolean().default(true),
  }).partial().optional(),
  project: z.object({
    id: z.string(), name: z.string(),
    files: z.array(z.object({ id: z.string(), name: z.string(), lang: z.enum(["html", "css", "js"]), content: z.string() })).min(1).max(100),
    packages: z.array(z.string()),
  }).passthrough(),
  expectedOutput: z.string().optional(),
  tests: z.array(z.object({ description: z.string(), expectedText: z.string() })).optional(),
}).refine(artifact => artifact.language === "python" ? artifact.runtime === "pyodide" : artifact.runtime === "browser", {
  message: "Python requires Pyodide; other languages require the browser runtime.",
}).refine(artifact => artifact.language !== "python" || artifact.project.files.length === 1 && artifact.project.files[0].name.endsWith(".py"), {
  message: "Python code blocks require one .py source file.",
});

export type CodeStudioArtifact = z.infer<typeof codeStudioArtifactSchema>;

/** Snapshot checks are deliberately textual, not arbitrary executable test code. */
export function checkCodeStudioOutput(artifact: CodeStudioArtifact, logs: string[]) {
  const output = logs.join("\n");
  const checks = [
    ...(artifact.expectedOutput ? [{ description: "Expected output", expectedText: artifact.expectedOutput }] : []),
    ...(artifact.tests ?? []),
  ];
  return checks.map(check => ({ description: check.description, passed: output.includes(check.expectedText) }));
}

export function createCodeStudioArtifact(project: SandboxProject): CodeStudioArtifact {
  return codeStudioArtifactSchema.parse({
    version: 2, artifactId: project.id, language: "multifile", runtime: "browser",
    mode: "split", execution: { autoRun: false },
    permissions: { edit: false, run: true, handoff: true }, project: structuredClone(project),
  });
}

export function learnerProject(artifact: CodeStudioArtifact): SandboxProject {
  return { ...structuredClone(artifact.project), id: crypto.randomUUID(), files: artifact.project.files.map(file => ({ ...file, id: crypto.randomUUID() })) };
}

/** Restore only known source contents, never paths, permissions or runtime settings. */
export function restoreLearnerWork(initial: SandboxProject, saved: unknown): SandboxProject {
  const parsed = z.array(z.object({ name: z.string(), content: z.string().max(1_000_000) })).max(100).safeParse(saved);
  if (!parsed.success) return initial;
  const contents = new Map(parsed.data.map(file => [file.name, file.content]));
  return { ...initial, files: initial.files.map(file => file.content.startsWith("data:") ? file : { ...file, content: contents.get(file.name) ?? file.content }) };
}

/** Local storage namespace, not a security or integrity hash. */
export function learnerWorkKey(artifact: CodeStudioArtifact): string {
  let hash = 2166136261;
  const source = JSON.stringify(artifact.project.files.map(({ name, content }) => [name, content]));
  for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
  return `lycium:code-studio:learner:${artifact.artifactId}:${artifact.version}:${(hash >>> 0).toString(16)}`;
}

/** Persist immediately so a reload cannot race the React commit that follows an editor keystroke. */
export function persistLearnerWork(artifact: CodeStudioArtifact | null, project: SandboxProject | null): void {
  if (!project || !artifact?.persistence?.saveLearnerWork || !artifact.permissions.edit) return;
  try {
    window.localStorage.setItem(learnerWorkKey(artifact),
      JSON.stringify(project.files.filter(file => !file.content.startsWith("data:")).map(({ name, content }) => ({ name, content }))));
  } catch { /* Storage quota or browser privacy settings may prevent persistence. */ }
}
