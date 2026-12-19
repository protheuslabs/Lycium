import { describe, expect, it } from "vitest";
import { inspectStudioDependencies } from "./codeStudioDependencies";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

it("reports missing peers and incompatible direct versions from locked metadata", () => {
  const project: SandboxProject = { id: "p", name: "test", files: [], packages: ["widget@1.0.0", "react@18.0.0"],
    browserPackageLock: {
      widget: { requested: "1.0.0", version: "1.0.0", dependencies: { helper: "^2" }, peerDependencies: { react: "^19" } },
      react: { requested: "18.0.0", version: "18.0.0" },
    } };
  const report = inspectStudioDependencies(project);
  expect(report.transitive).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: "helper", status: "missing" }),
    expect.objectContaining({ name: "react", status: "conflict" }),
  ]));
  expect(report.errors.join(" ")).toContain("Peer dependency react");
});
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
