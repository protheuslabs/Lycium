import { z } from "zod";
import type { SandboxProject } from "./codePlaygroundHelpers";

/** Portable instructional artifact. Learner edits are separate from this initial state. */
export const codeStudioArtifactSchema = z.object({
  version: z.literal(2),
  artifactId: z.string().min(1).max(200),
  language: z.enum(["javascript", "typescript", "html", "css", "multifile"]),
  runtime: z.literal("browser"),
  mode: z.enum(["static", "editable", "console", "split", "results", "sandbox", "playground"]),
  execution: z.object({ autoRun: z.boolean().default(false) }),
  permissions: z.object({ edit: z.boolean(), run: z.boolean(), handoff: z.boolean() }),
  project: z.object({
    id: z.string(), name: z.string(),
    files: z.array(z.object({ id: z.string(), name: z.string(), lang: z.enum(["html", "css", "js"]), content: z.string() })).min(1).max(100),
    packages: z.array(z.string()),
  }).passthrough(),
  expectedOutput: z.string().optional(),
  tests: z.array(z.object({ description: z.string(), expectedText: z.string() })).optional(),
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
