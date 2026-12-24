import { describe, expect, it } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { checkCodeStudioOutput, codeStudioArtifactSchema, createCodeStudioArtifact, learnerProject, learnerWorkKey, persistLearnerWork, restoreLearnerWork } from "./codeStudioArtifact";

describe("instructional code artifacts", () => {
  it("restores known source contents without changing artifact configuration", () => {
    const artifact = createCodeStudioArtifact(makeProject("Lesson", "counter"));
    const initial = learnerProject(artifact);
    const file = initial.files[0];
    const restored = restoreLearnerWork(initial, [{ name: file.name, content: "edited" }, { name: "../other.js", content: "ignored" }]);
    expect(restored.files[0]).toEqual({ ...file, content: "edited" });
    expect(restored.files).toHaveLength(initial.files.length);
    expect(artifact.project.files[0].content).not.toBe("edited");
    expect(restoreLearnerWork(initial, "bad")).toEqual(initial);
  });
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
  it("writes opt-in learner work immediately", () => {
    const store = new Map<string, string>();
    const previous = globalThis.window;
    Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: {
      setItem: (key: string, value: string) => { store.set(key, value); },
      getItem: (key: string) => store.get(key) ?? null,
    } } });
    const artifact = { ...createCodeStudioArtifact(makeProject("Lesson", "counter")), permissions: { edit: true, run: true, handoff: true }, persistence: { saveLearnerWork: true } };
    const learner = learnerProject(artifact);
    learner.files[0].content = "<!-- learner edit -->";
    persistLearnerWork(artifact, learner);
    expect(JSON.parse(store.get(learnerWorkKey(artifact)) ?? "[]")[0].content).toBe("<!-- learner edit -->");
    persistLearnerWork({ ...artifact, persistence: { saveLearnerWork: false } }, learner);
    expect(store.size).toBe(1);
    Object.defineProperty(globalThis, "window", { configurable: true, value: previous });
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
