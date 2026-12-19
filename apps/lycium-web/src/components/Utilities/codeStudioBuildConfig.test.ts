import { describe, expect, it, vi } from "vitest";
import { studioAliasPaths, studioBuildConfig } from "./codeStudioBuildConfig";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import type { SandboxProject } from "./codePlaygroundHelpers";

vi.mock("esbuild-wasm", async () => {
  const esbuild = await import("esbuild");
  return { ...esbuild, initialize: async () => undefined };
});

describe("project-local TypeScript configuration", () => {
  it("resolves inherited paths relative to the declaring config and applies overrides", () => {
    const config = studioBuildConfig({ files: [
      { name: "tsconfig.json", content: '{"extends":"./config/base","compilerOptions":{"target":"ES2020"}}' },
      { name: "config/base.json", content: '{"compilerOptions":{"baseUrl":"../src","paths":{"@/*":["*"]},"strict":true}}' }
    ] });
    expect(config.compilerOptions).toMatchObject({ target: "ES2020", strict: true });
    expect(studioAliasPaths("@/value", config)).toContain("src/value");
  });

  it("rejects cycles, missing files, escaping paths and package configurations", () => {
    const read = (parent: string) => studioBuildConfig({ files: [
      { name: "tsconfig.json", content: JSON.stringify({ extends: parent }) },
      { name: "base.json", content: '{"extends":"./tsconfig.json"}' }
    ] });
    expect(() => read("./base")).toThrow(/Circular/);
    expect(() => read("./missing")).toThrow(/Missing/);
    expect(() => read("../outside")).toThrow(/inside the project/);
    expect(() => read("@tsconfig/node")).toThrow(/project-local/);
  });

  it("resolves path mappings without baseUrl relative to their config", () => {
    const config = studioBuildConfig({ files: [
      { name: "tsconfig.json", content: '{"extends":"./config/base.json"}' },
      { name: "config/base.json", content: '{"compilerOptions":{"paths":{"@/*":["../src/*"]}}}' }
    ] });
    expect(studioAliasPaths("@/value", config)[0]).toBe("src/value");
  });

  it("rebuilds when an inherited configuration changes", async () => {
    const project: SandboxProject = { id: "config-cache", name: "Config", packages: [], entryFile: "main.ts", files: [
      { id: "main", name: "main.ts", lang: "js", content: 'import { value } from "@/value"; console.log(value);' },
      { id: "config", name: "tsconfig.json", lang: "js", content: '{"extends":"./base"}' },
      { id: "base", name: "base.json", lang: "js", content: '{"compilerOptions":{"paths":{"@/*":["old/*"]}}}' },
      { id: "old", name: "old/value.ts", lang: "js", content: 'export const value = "old-value";' },
      { id: "new", name: "new/value.ts", lang: "js", content: 'export const value = "new-value";' }
    ] };
    const first = await compileSandboxProject(project);
    expect(first.files.find(file => file.id === "main")?.content).toContain("old-value");
    const next = await compileSandboxProject({ ...project, files: project.files.map(file => file.id === "base"
      ? { ...file, content: '{"compilerOptions":{"paths":{"@/*":["new/*"]}}}' } : file) });
    expect(next.files.find(file => file.id === "main")?.content).toContain("new-value");
  });
});
