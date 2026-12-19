import { describe, expect, it } from "vitest";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { createProjectDirectory, editProjectSelection, projectPath, removeProjectPath, transferProjectPath, writeProjectText } from "./codeStudioFilesystem";

it("invalidates dependency snapshots when an agent edits package.json", () => {
  const project: SandboxProject = { id: "p", name: "p", packages: ["react"], files: [
    { id: "m", name: "package.json", lang: "js", content: '{"dependencies":{"react":"^19"}}' },
  ], browserPackageLock: { react: { requested: "^19", version: "19.2.0" } }, browserTypeFiles: { "node_modules/react/index.d.ts": "export {}" } };
  expect(writeProjectText(project, "package.json", project.files[0]!.content).browserPackageLock).toEqual(project.browserPackageLock);
  const changed = writeProjectText(project, "package.json", '{"dependencies":{"react":"^18"}}');
  expect(changed.browserPackageLock).toBeUndefined();
  expect(changed.browserTypeFiles).toBeUndefined();
  expect(project.browserPackageLock?.react?.version).toBe("19.2.0");
});

const project: SandboxProject = {
  id: "p", name: "Test", packages: [], entryFile: "src/main.ts", folders: ["src", "src/empty", "assets"],
  files: [
    { id: "main", name: "src/main.ts", lang: "js", content: "export const n = 1" },
    { id: "asset", name: "assets/image.png", lang: "js", content: "data:image/png;base64,AA==" },
  ],
};
describe("project filesystem", () => {
  it("repairs module-relative asset URLs and preserves query and fragment suffixes", () => {
    const source: SandboxProject = { ...project, files: [
      { id: "main", name: "src/main.ts", lang: "js", content: 'const image = new URL("../assets/image.png?v=2#icon", import.meta.url);' },
      project.files[1]!,
      { id: "css", name: "src/style.css", lang: "css", content: 'body { background: url("../assets/image.png?v=3#preview") }' },
    ] };
    const moved = transferProjectPath(source, "assets/image.png", "src/image.png", "move");
    expect(moved.files[0]!.content).toContain('new URL("./image.png?v=2#icon", import.meta.url)');
    expect(moved.files[2]!.content).toContain('url("./image.png?v=3#preview")');
    expect(source.files[0]!.content).toContain("../assets/image.png");
  });
  it("preserves selected preview identity through moves and clears deleted previews", () => {
    const source: SandboxProject = { ...project, previewDocument: "src/about.html", files: [
      ...project.files, { id: "page", name: "src/about.html", lang: "html", content: "<h1>About</h1>" },
    ] };
    const moved = transferProjectPath(source, "src", "pages", "move");
    expect(moved.previewDocument).toBe("pages/about.html");
    expect(removeProjectPath(moved, "pages/about.html").previewDocument).toBeUndefined();
    expect(source.previewDocument).toBe("src/about.html");
  });
  it("updates language and entry metadata on rename without altering the original", () => {
    const renamed = transferProjectPath(project, "src/main.ts", "src/main.css", "move");
    expect(renamed.files.find(file => file.id === "main")).toMatchObject({ name: "src/main.css", lang: "css" });
    expect(renamed.entryFile).toBe("src/main.css");
    expect(() => transferProjectPath(project, "src/main.ts", "assets/image.png", "move")).toThrow();
    expect(project.entryFile).toBe("src/main.ts");
  });
  it("repairs HTML and CSS asset references when moving an asset", () => {
    const source: SandboxProject = { ...project, files: [
      { id: "html", name: "index.html", lang: "html", content: '<img src="./assets/image.png">' },
      { id: "css", name: "styles.css", lang: "css", content: 'body { background: url("./assets/image.png") }' },
      project.files[1]!,
    ] };
    const moved = transferProjectPath(source, "assets/image.png", "image.png", "move");
    expect(moved.files[0]!.content).toContain('src="./image.png"');
    expect(moved.files[1]!.content).toContain('url("./image.png")');
  });
  it("repairs incoming and outgoing local imports when moving a module", () => {
    const source: SandboxProject = { ...project, files: [
      { id: "app", name: "src/main.ts", lang: "js", content: 'import { n } from "./value";' },
      { id: "value", name: "src/value.ts", lang: "js", content: 'import { x } from "./other"; export const n = x;' },
      { id: "other", name: "src/other.ts", lang: "js", content: 'export const x = 1;' },
    ] };
    const moved = transferProjectPath(source, "src/value.ts", "assets/value.ts", "move");
    expect(moved.files.find(file => file.id === "app")?.content).toContain('"../assets/value"');
    expect(moved.files.find(file => file.id === "value")?.content).toContain('"../src/other"');
    expect(source.files[0]!.content).toContain('"./value"');
  });
  it("applies selections atomically and ignores children of selected folders", () => {
    const copied = editProjectSelection(project, ["src", "src/main.ts"], "copy", "assets");
    expect(copied.files.some(file => file.name === "assets/src/main.ts")).toBe(true);
    expect(copied.folders).toContain("assets/src/empty");
    const removed = editProjectSelection(project, ["src", "src/main.ts"], "delete");
    expect(removed.files).toHaveLength(1);
    expect(() => editProjectSelection(project, ["src", "assets"], "move", "assets")).toThrow();
    expect(project.files).toHaveLength(2);
  });
  it("normalizes paths and rejects traversal and ambiguous separators", () => {
    expect(projectPath("../main.ts", "/src")).toBe("/main.ts");
    expect(() => projectPath("../../secret", "/src")).toThrow();
    expect(() => projectPath("a\\b")).toThrow();
    expect(() => projectPath("a\0b")).toThrow();
  });
  it("moves complete trees with stable identities and entrypoints", () => {
    const moved = transferProjectPath(project, "src", "assets/source", "move");
    expect(moved.entryFile).toBe("assets/source/main.ts");
    expect(moved.folders).toContain("assets/source/empty");
    expect(moved.files.find(file => file.id === "main")?.name).toBe("assets/source/main.ts");
    expect(project.entryFile).toBe("src/main.ts");
  });
  it("copies binary files and empty folders without overwriting", () => {
    const copied = transferProjectPath(project, "assets", "backup", "copy");
    expect(copied.files.find(file => file.name === "backup/image.png")?.content).toContain("data:image/png");
    expect(copied.files.find(file => file.name === "backup/image.png")?.id).not.toBe("asset");
    expect(() => transferProjectPath(project, "src", "src/nested", "move")).toThrow();
    expect(() => transferProjectPath(project, "src", "assets", "copy")).toThrow();
  });
  it("validates compound writes and deletes before changing the input", () => {
    expect(() => createProjectDirectory(project, "src/main.ts/nested", true)).toThrow();
    const made = createProjectDirectory(project, "src/generated/deep", true);
    const written = writeProjectText(made, "src/generated/deep/out.txt", "result");
    expect(written.files.some(file => file.name.endsWith("out.txt"))).toBe(true);
    expect(() => writeProjectText(project, "assets/image.png", "bad")).toThrow();
    expect(() => removeProjectPath(project, "src")).toThrow();
    const removed = removeProjectPath(project, "src", true);
    expect(removed.entryFile).toBeUndefined();
    expect(removed.files).toHaveLength(1);
    expect(() => removeProjectPath(removed, "assets", true)).toThrow();
    expect(() => removeProjectPath(project, "/", true)).toThrow();
  });
});
