import { describe, expect, it, vi } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { buildPlaygroundPages } from "./playgroundExport";
import { compileSandboxProject } from "./codePlaygroundCompiler";

vi.mock("esbuild-wasm", async () => {
  const esbuild = await import("esbuild");
  return { ...esbuild, initialize: async () => undefined };
});

describe("Classic portable builds", () => {
  it("keeps selected Classic previews executable without attaching scripts to static multi-page documents", async () => {
    const classic = makeProject("Counter", "counter");
    const compiled = await compileSandboxProject({ ...classic, previewDocument: "index.html" });
    expect(compiled.files.find(file => file.name === "script.js")?.content).toContain("Counter initialized");
    const staticPages = { ...classic, previewDocument: "index.html", files: [...classic.files,
      { id: "about", name: "about.html", lang: "html" as const, content: "<h1>About</h1>" }] };
    const page = await compileSandboxProject(staticPages);
    expect(page.entryFile).toBeUndefined();
    expect(page.files.some(file => file.name === "script.js")).toBe(false);
  });
  it("includes the implicit JavaScript entry when HTML has no script tag", async () => {
    const project = makeProject("Counter", "counter");
    const [page] = await buildPlaygroundPages(project);
    expect(page.html).toContain("Counter initialized");
    expect(page.html).toContain("<script type=\"module\">");
  });
});
