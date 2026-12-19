import { describe, expect, it } from "vitest";
import { StudioWatch } from "./codeStudioWatch";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

describe("Studio change journal", () => {
  const project: SandboxProject = { id: "a", name: "A", packages: [], files: [{ id: "1", name: "a.js", lang: "js", content: "one" }] };
  it("tracks changes without exposing file contents or other projects", () => {
    const watch = new StudioWatch();
    watch.observe(project);
    watch.observe({ ...project, files: [{ ...project.files[0]!, content: "two" }, { id: "2", name: "b.js", lang: "js", content: "secret" }] });
    watch.observe({ ...project, files: [] });
    expect(watch.since("a", 0)).toEqual({ revision: 2, reset: false, events: [
      { revision: 1, changes: [{ path: "a.js", kind: "modified" }, { path: "b.js", kind: "added" }] },
      { revision: 2, changes: [{ path: "a.js", kind: "deleted" }, { path: "b.js", kind: "deleted" }] },
    ] });
    expect(watch.since("b", 0).reset).toBe(true);
    expect(() => watch.since("a", -1)).toThrow();
  });
  it("requires resynchronization when history has expired", () => {
    const watch = new StudioWatch(); watch.observe(project);
    for (let i = 0; i < 55; i++) watch.observe({ ...project, files: [{ ...project.files[0]!, content: String(i) }] });
    expect(watch.since("a", 0)).toMatchObject({ revision: 55, reset: true, events: [] });
    expect(watch.since("a", 54).events).toHaveLength(1);
  });
});
