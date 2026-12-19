import { expect, it, vi } from "vitest";
import { studioPackageStylesheetUrl } from "./codeStudioCdnUrl";
import { compileSandboxProject } from "../components/Utilities/codePlaygroundCompiler";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

vi.mock("esbuild-wasm", async () => {
  const esbuild = await import("esbuild");
  return { ...esbuild, initialize: async () => undefined };
});

const project: SandboxProject = { id: "package-css", name: "Styles", packages: ["bootstrap@5.3.3"], entryFile: "main.js", files: [
  { id: "main", name: "main.js", lang: "js", content: 'import "bootstrap/dist/css/bootstrap.min.css"; import "./style.css";' },
  { id: "css", name: "style.css", lang: "css", content: '@import "bootstrap/dist/css/bootstrap.min.css"; body { color: red }' },
] };

it("resolves declared pinned stylesheet paths without accepting traversal or undeclared packages", () => {
  expect(studioPackageStylesheetUrl("bootstrap/dist/css/bootstrap.min.css", project))
    .toBe("https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css");
  expect(studioPackageStylesheetUrl("bootstrap/../private.css", project)).toBeNull();
  expect(studioPackageStylesheetUrl("other/style.css", project)).toBeNull();
});

it("loads JavaScript CSS imports as stylesheets and preserves CSS import rules", async () => {
  const result = await compileSandboxProject(project);
  const js = result.files.find(file => file.id === "main")!.content;
  const css = result.files.find(file => file.lang === "css")!.content;
  expect(js).toContain("createElement(\"link\")");
  expect(js).toContain("bootstrap@5.3.3/dist/css/bootstrap.min.css");
  expect(css).toContain("https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css");
});
