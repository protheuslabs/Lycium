import { describe, expect, it } from "vitest";
import { undoStudioFileOperation } from "./codeStudioUndo";
import type { SandboxProject } from "./codePlaygroundHelpers";

const before: SandboxProject = {
  id: "p", name: "Project", packages: [],
  files: [{ id: "a", name: "a.js", lang: "js", content: "old" }],
};
const after = { ...before, files: [] };

describe("file operation undo", () => {
  it("restores a deleted file without discarding subsequent edits", () => {
    const current: SandboxProject = { ...after, name: "Renamed", files: [{ id: "b", name: "b.js", lang: "js", content: "new" }] };
    const restored = undoStudioFileOperation(current, { before, after });
    expect(restored.name).toBe("Renamed");
    expect(restored.files.map(f => f.content).sort()).toEqual(["new", "old"]);
  });
  it("rejects collisions instead of overwriting new work", () => {
    const current: SandboxProject = { ...after, files: [{ id: "b", name: "a.js", lang: "js", content: "new" }] };
    expect(() => undoStudioFileOperation(current, { before, after })).toThrow(/occupies/);
  });
  it("rejects changes to files created by the operation", () => {
    const current = { ...before, files: [{ ...before.files[0], content: "edited" }] };
    expect(() => undoStudioFileOperation(current, { before: after, after: before })).toThrow(/changed/);
  });
});
