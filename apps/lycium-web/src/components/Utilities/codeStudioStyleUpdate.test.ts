import { describe, expect, it } from "vitest";
import { isStudioStyleOnlyUpdate } from "./codeStudioStyleUpdate";
import type { SandboxProject } from "./codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Project", packages: [], files: [
  { id: "js", name: "main.js", lang: "js", content: 'import "./app.css"; let count = 0;' },
  { id: "css", name: "app.css", lang: "css", content: "body { color: red }" },
] };
const edit = (name: string, content: string): SandboxProject => ({ ...project, files: project.files.map(file => file.name === name ? { ...file, content } : file) });
describe("style-only preview updates", () => {
  it("preserves state with unchanged binary assets but reloads when assets change", () => {
    const withAsset = { ...project, files: [...project.files, { id: "asset", name: "logo.png", lang: "js" as const, content: "data:image/png;base64,YQ==" }] };
    const changed = { ...withAsset, files: withAsset.files.map(file => file.id === "css" ? { ...file, content: "body { color: blue }" } : file) };
    expect(isStudioStyleOnlyUpdate(withAsset, changed)).toBe(true);
    expect(isStudioStyleOnlyUpdate(withAsset, { ...changed, files: changed.files.map(file => file.id === "asset" ? { ...file, content: "data:image/png;base64,Yg==" } : file) })).toBe(false);
  });
  it("allows imported plain CSS without rerunning JavaScript", () => {
    expect(isStudioStyleOnlyUpdate(project, edit("app.css", "body { color: blue }"))).toBe(true);
    expect(isStudioStyleOnlyUpdate(project, edit("main.js", "let count = 1"))).toBe(false);
  });
  it("rejects module CSS and structural changes", () => {
    const module = { ...project, files: project.files.map(file => file.id === "css" ? { ...file, name: "app.module.css" } : file) };
    expect(isStudioStyleOnlyUpdate(module, { ...module, files: module.files.map(file => file.id === "css" ? { ...file, content: "x" } : file) })).toBe(false);
    expect(isStudioStyleOnlyUpdate(project, { ...edit("app.css", "blue"), name: "Other" })).toBe(false);
  });
});
