import { describe, expect, it } from "vitest";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { replaceStudioMatches, searchStudioProject } from "./codeStudioProjectSearch";

const project: SandboxProject = { id: "p", name: "P", packages: [], files: [
  { id: "a", name: "a.js", lang: "js", content: "foo.bar\nFOO.bar" },
  { id: "b", name: "image.png", lang: "js", content: "data:image/png;base64,Zm9v" },
] };
describe("project search", () => {
  it("restricts replacement to selected files", () => {
    const other = { id: "c", name: "other.js", lang: "js" as const, content: "foo.bar" };
    const result = replaceStudioMatches({ ...project, files: [...project.files, other] }, { query: "foo.bar", caseSensitive: false, regex: false }, "new", new Set(["c"]));
    expect(result.files[0]).toBe(project.files[0]);
    expect(result.files[2]?.content).toBe("new");
  });
  it("uses literal matching and replacement by default, excluding binary files", () => {
    const options = { query: "foo.bar", caseSensitive: false, regex: false };
    expect(searchStudioProject(project, options).map(r => [r.line, r.from, r.to])).toEqual([[1, 0, 7], [2, 8, 15]]);
    const result = replaceStudioMatches(project, options, "$&");
    expect(result.files[0]?.content).toBe("$&\n$&");
    expect(result.files[1]).toBe(project.files[1]);
    expect(project.files[0]?.content).toBe("foo.bar\nFOO.bar");
  });
  it("supports regex captures and rejects invalid expressions", () => {
    const options = { query: "(foo)\\.bar", caseSensitive: false, regex: true };
    expect(replaceStudioMatches(project, options, "$1!").files[0]?.content).toBe("foo!\nFOO!");
    expect(searchStudioProject(project, { ...options, query: "[" })).toEqual([]);
    expect(() => replaceStudioMatches(project, { ...options, query: "[" }, "")).toThrow();
  });
});
