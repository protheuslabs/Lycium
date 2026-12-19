import { describe, expect, it, vi } from "vitest";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import type { SandboxProject } from "./codePlaygroundHelpers";

vi.mock("esbuild-wasm", async () => {
  const esbuild = await import("esbuild");
  return { ...esbuild, initialize: async () => undefined };
});

describe("browser asset queries", () => {
  const project: SandboxProject = { id: "asset-query", name: "Assets", packages: [], entryFile: "src/main.ts", files: [
    { id: "main", name: "src/main.ts", lang: "js", content: 'import text from "../assets/message.txt?raw"; import logo from "../assets/logo.svg?url"; console.log(text, logo);' },
    { id: "text", name: "assets/message.txt", lang: "js", content: "Hello from file" },
    { id: "logo", name: "assets/logo.svg", lang: "js", content: "data:image/svg+xml;base64,PHN2Zy8+" },
  ] };
  it("bundles raw text and asset URLs from nested imports", async () => {
    const result = await compileSandboxProject(project);
    const code = result.files.find(file => file.id === "main")!.content;
    expect(code).toContain("Hello from file");
    expect(code).toContain("data:image/svg+xml;base64,PHN2Zy8+");
    const updated = await compileSandboxProject({ ...project, files: project.files.map(file =>
      file.id === "text" ? { ...file, content: "Updated text" } : file) });
    expect(updated.files.find(file => file.id === "main")!.content).toContain("Updated text");
  });
  it("reports missing queried assets", async () => {
    await expect(compileSandboxProject({ ...project, files: project.files.filter(file => file.id !== "logo") }))
      .rejects.toThrow(/Cannot resolve/);
  });
});
