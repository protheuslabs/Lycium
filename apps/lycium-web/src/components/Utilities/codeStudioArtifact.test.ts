import { describe, expect, it } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { codeStudioArtifactSchema, createCodeStudioArtifact, learnerProject } from "./codeStudioArtifact";

describe("instructional code artifacts", () => {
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
});
