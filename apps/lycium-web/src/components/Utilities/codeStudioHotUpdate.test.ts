import { expect, it } from "vitest";
import { isStudioHotUpdate } from "./codeStudioHotUpdate";
import type { SandboxProject } from "./codePlaygroundHelpers";

it("only opts in for script changes with a stable explicit handler", () => {
  const project: SandboxProject = { id: "p", name: "p", packages: [], entryFile: "index.js", files: [{ id: "j", name: "index.js", lang: "js", content: "export function onStudioUpdate(module) {}" }] };
  const next = structuredClone(project); next.files[0]!.content = "export function onStudioUpdate(module) { return true; }";
  expect(isStudioHotUpdate(project, next)).toBe(true);
  next.files[0]!.content = "console.log('no handler')";
  expect(isStudioHotUpdate(project, next)).toBe(false);
  next.files[0]!.content = project.files[0]!.content; next.name = "changed";
  expect(isStudioHotUpdate(project, next)).toBe(false);
});
