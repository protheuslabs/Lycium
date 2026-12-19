import { expect, it } from "vitest";
import { prepareStudioLanguageReview } from "./codeStudioLanguageEdits";
import type { SandboxProject } from "./codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Project", packages: [], files: [
  { id: "a", name: "a.ts", lang: "js", content: "const x = 1;" },
  { id: "b", name: "b.ts", lang: "js", content: "use(x);" },
] };

it("prepares multi-file changes without modifying the original project", () => {
  const changes = [{ fileName: "a.ts", start: 6, length: 1, text: "value" }, { fileName: "b.ts", start: 4, length: 1, text: "value" }];
  expect(prepareStudioLanguageReview(project, { description: "Rename", changes })).toEqual([
    { path: "a.ts", before: "const x = 1;", after: "const value = 1;" },
    { path: "b.ts", before: "use(x);", after: "use(value);" },
  ]);
  expect(project.files[0]?.content).toBe("const x = 1;");
});

it("rejects missing, overlapping and out-of-range edits", () => {
  for (const changes of [
    [{ fileName: "missing.ts", start: 0, length: 0, text: "x" }],
    [{ fileName: "a.ts", start: 1, length: 3, text: "" }, { fileName: "a.ts", start: 2, length: 1, text: "" }],
    [{ fileName: "a.ts", start: 100, length: 0, text: "x" }],
  ]) expect(() => prepareStudioLanguageReview(project, { description: "Fix", changes })).toThrow();
});
