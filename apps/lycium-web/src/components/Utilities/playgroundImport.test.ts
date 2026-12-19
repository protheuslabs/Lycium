import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importPlayground } from "./playgroundImport";
import { preparePlaygroundProject } from "./playgroundPipeline";
import { DEFAULT_PLAYGROUND_CONFIG } from "./playgroundPipeline";

function archive(files: Record<string, string>) {
  const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return new File([new Uint8Array(bytes)], "example.zip");
}

describe("portable playground imports", () => {
  it("restores an exported build manifest without reusing project identities", async () => {
    const original = { id: "old", name: "Example", files: [{ id: "file", name: "src/main.ts", lang: "js", content: "export const x = 1" }], packages: ["react@19.2.0"], entryFile: "src/main.ts", folders: ["src"], browserPackageLock: { react: { requested: "19.2.0", version: "19.2.0" } }, browserTypeFiles: { "node_modules/react/index.d.ts": "export {}" }, playground: { ...DEFAULT_PLAYGROUND_CONFIG, javascript: "typescript" } };
    const project = await importPlayground(archive({ "playground.json": JSON.stringify(original), "dist/index.html": "built" }));
    expect(project.id).not.toBe(original.id);
    expect(project.files[0].id).not.toBe("file");
    expect(project).toMatchObject({ name: original.name, entryFile: original.entryFile, folders: original.folders, packages: original.packages, browserPackageLock: original.browserPackageLock, browserTypeFiles: original.browserTypeFiles, playground: original.playground });
  });
  it("rejects unsafe paths and malformed settings in embedded manifests", async () => {
    const base = { name: "Bad", files: [{ name: "../secret", lang: "js", content: "x" }], packages: [] };
    await expect(importPlayground(archive({ "playground.json": JSON.stringify(base) }))).rejects.toThrow("Invalid playground file");
    const safe = { ...base, files: [{ name: "main.js", lang: "js", content: "x" }] };
    await expect(importPlayground(archive({ "playground.json": JSON.stringify({ ...safe, entryFile: "missing.js" }) }))).rejects.toThrow("entry file");
    await expect(importPlayground(archive({ "playground.json": JSON.stringify({ ...safe, browserTypeFiles: { "../index.d.ts": "export {}" } }) }))).rejects.toThrow("type snapshot");
    await expect(importPlayground(archive({ "playground.json": JSON.stringify({ ...safe, playground: { ...DEFAULT_PLAYGROUND_CONFIG, resources: [{ id: "x", kind: "script", enabled: true, url: "javascript:alert(1)" }] } }) }))).rejects.toThrow("resource");
  });
  it("preserves root package dependencies alongside CodePen src without installing packages", async () => {
    const project = await importPlayground(archive({
      "src/index.html": "<main>Example</main>", "src/main.tsx": "export const value = 1;",
      "dist/index.html": "<p>Built</p>",
      "package.json": JSON.stringify({ dependencies: { react: "^18.3.1", "@scope/widget": "1.2.0", unsafe: "file:../private" } }),
    }));
    expect(project.packages).toEqual(["react@^18.3.1", "@scope/widget@1.2.0"]);
    expect(project.files.some(f => f.name === "dist/index.html")).toBe(false);
    expect(project.entryFile).toBe("main.tsx");
  });
  it("recognizes Stylus source without changing its content", async () => {
    const project = await importPlayground(archive({ "src/styles.styl": "accent = red\nbody\n  color accent" }));
    expect(project.playground?.css).toBe("stylus");
    expect(project.files.find(f => f.name === "styles.styl")?.content).toContain("color accent");
  });
  it("recognizes Pug source without parsing it as HTML", async () => {
    const project = await importPlayground(archive({ "src/index.pug": "h1 Hello\n  span world" }));
    expect(project.playground?.html).toBe("pug");
    expect(project.files.find(f => f.name === "index.pug")?.content).toBe("h1 Hello\n  span world");
  });
  it("preserves authored Markdown and CoffeeScript while compiling a preview", async () => {
    const project = await importPlayground(archive({ "src/index.md": "# Hello", "src/main.coffee": "square = (x) -> x * x" }));
    expect(project.playground?.html).toBe("markdown");
    expect(project.playground?.javascript).toBe("coffee");
    const preview = await preparePlaygroundProject(project);
    expect(preview.files.find(f => f.name === "main.js")?.content).toContain("function");
    expect(project.files.find(f => f.name === "main.coffee")?.content).toContain("->");
  });
  it("rejects case-insensitive conflicts", async () => {
    await expect(importPlayground(archive({ "src/index.html": "a", "src/INDEX.html": "b" }))).rejects.toThrow("Conflicting");
  });
  it("rejects malformed archives", async () => {
    await expect(importPlayground(new File(["not a zip"], "bad.zip"))).rejects.toThrow();
  });
});
