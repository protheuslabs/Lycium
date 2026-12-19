import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importPlayground } from "./playgroundImport";
import { preparePlaygroundProject } from "./playgroundPipeline";

function archive(files: Record<string, string>) {
  const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
  return new File([new Uint8Array(bytes)], "example.zip");
}

describe("portable playground imports", () => {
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
