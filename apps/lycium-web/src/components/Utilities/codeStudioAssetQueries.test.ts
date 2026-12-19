import { describe, expect, it, vi } from "vitest";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import type { SandboxProject } from "./codePlaygroundHelpers";

vi.mock("esbuild-wasm", async () => {
  const esbuild = await import("esbuild");
  return { ...esbuild, initialize: async () => undefined };
});

describe("browser asset queries", () => {
  it("resolves aliased queries and CSS asset URLs through the project filesystem", async () => {
    const project: SandboxProject = { id: "alias-query", name: "Alias", packages: [], entryFile: "src/main.ts", files: [
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"compilerOptions":{"baseUrl":".","paths":{"@/*":["src/*"]}}}' },
      { id: "main", name: "src/main.ts", lang: "js", content: 'import logo from "@/logo.svg?url"; import text from "@/note.txt?raw"; import "./style.css"; console.log(logo, text);' },
      { id: "css", name: "src/style.css", lang: "css", content: 'body { background-image: url("@/logo.svg"); }' },
      { id: "logo", name: "src/logo.svg", lang: "js", content: '<svg xmlns="http://www.w3.org/2000/svg"/>' },
      { id: "text", name: "src/note.txt", lang: "js", content: "Aliased note" },
    ] };
    const result = await compileSandboxProject(project);
    const code = result.files.find(file => file.id === "main")!.content;
    expect(code).toContain("Aliased note");
    expect(code).toContain("data:image/svg+xml");
    expect(result.files.find(file => file.lang === "css")!.content).toContain("data:image/svg+xml");
    const updated = await compileSandboxProject({ ...project, files: project.files.map(file =>
      file.id === "text" ? { ...file, content: "Updated alias" } : file) });
    expect(updated.files.find(file => file.id === "main")!.content).toContain("Updated alias");
  });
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
