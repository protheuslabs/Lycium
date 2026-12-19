import { describe, expect, it } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { checkCodeStudioOutput, codeStudioArtifactSchema, createCodeStudioArtifact, learnerProject } from "./codeStudioArtifact";

describe("instructional code artifacts", () => {
  it("validates optional author control preferences independently of permissions", () => {
    const artifact = createCodeStudioArtifact(makeProject("Lesson", "counter"));
    expect(codeStudioArtifactSchema.parse({ ...artifact, controls: { copySource: false } }).controls?.copySource).toBe(false);
    expect(codeStudioArtifactSchema.safeParse({ ...artifact, controls: { run: "yes" } }).success).toBe(false);
  });
  it("checks observed console output without executing supplied test code", () => {
    const artifact = { ...createCodeStudioArtifact(makeProject("Lesson", "counter")), expectedOutput: "42",
      tests: [{ description: "Greeting", expectedText: "hello" }] };
    expect(checkCodeStudioOutput(artifact, ["answer 42"])).toEqual([
      { description: "Expected output", passed: true }, { description: "Greeting", passed: false },
    ]);
  });
  it("keeps learner edits independent of the original artifact", () => {
    const artifact = createCodeStudioArtifact(makeProject("Lesson", "counter"));
    const learner = learnerProject(artifact);
    expect(learner.id).not.toBe(artifact.project.id);
    learner.files[0].content = "changed";
    expect(artifact.project.files[0].content).not.toBe("changed");
    expect(artifact.execution.autoRun).toBe(false);
  });
  it("rejects unsupported runtimes and empty projects", () => {
    const artifact = createCodeStudioArtifact(makeProject("Lesson", "counter"));
    expect(codeStudioArtifactSchema.safeParse({ ...artifact, runtime: "node" }).success).toBe(false);
    expect(codeStudioArtifactSchema.safeParse({ ...artifact, project: { ...artifact.project, files: [] } }).success).toBe(false);
  });
  it("requires an explicit Pyodide runtime and a single Python file", () => {
    const artifact = createCodeStudioArtifact(makeProject("Lesson", "counter"));
    const python = { ...artifact, language: "python", runtime: "pyodide", project: { ...artifact.project,
      files: [{ id: "py", name: "main.py", lang: "js", content: "print(42)" }] } };
    expect(codeStudioArtifactSchema.safeParse(python).success).toBe(true);
    expect(codeStudioArtifactSchema.safeParse({ ...python, runtime: "browser" }).success).toBe(false);
    expect(codeStudioArtifactSchema.safeParse({ ...python, project: artifact.project }).success).toBe(false);
  });
});
