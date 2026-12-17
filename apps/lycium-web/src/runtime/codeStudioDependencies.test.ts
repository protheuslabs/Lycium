import { describe, expect, it } from "vitest";
import { inspectStudioDependencies } from "./codeStudioDependencies";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
const project: SandboxProject = { id: "p", name: "Test", packages: ["react@19"], files: [
  { id: "manifest", name: "package.json", lang: "js", content: '{"dependencies":{"react":"19.2.0","local":"file:../local"}}' },
] };
describe("dependency inspection", () => {
  it("reports declared versions and unsupported sources without network requests", () => {
    const report = inspectStudioDependencies(project);
    expect(report.packages).toContainEqual({ name: "react", requested: "19.2.0", source: "package.json", resolution: "cdn" });
    expect(report.errors).toContain("Unsupported browser dependency: local");
    expect(inspectStudioDependencies({ ...project, files: [{ ...project.files[0], content: "{" }] }).errors).toContain("package.json is not valid JSON.");
  });
});
