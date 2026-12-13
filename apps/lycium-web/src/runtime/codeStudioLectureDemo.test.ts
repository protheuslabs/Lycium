import { describe, expect, it } from "vitest";
import { buildCodeStudioLectureDemo, parseCodeStudioLectureDemo } from "./codeStudioLectureDemo";

describe("Code Studio lecture demos", () => {
  it("creates a chronologically ordered demo from project snapshots and the current draft", () => {
    const project = { name: "Counter", entryFile: "App.tsx", files: [{ name: "App.tsx", lang: "js", content: "const count = 2" }] };
    const snapshots = [
      { id: "snapshot-2", createdAt: 20, project: { ...project, files: [{ ...project.files[0]!, content: "const count = 1" }] } },
      { id: "snapshot-1", createdAt: 10, project: { ...project, files: [{ ...project.files[0]!, content: "const count = 0" }] } },
    ];
    expect(buildCodeStudioLectureDemo(project, snapshots).stages.map((stage) => stage.files[0]?.content)).toEqual(["const count = 0", "const count = 1", "const count = 2"]);
  });

  it("rejects traversal paths and executable data URLs as files", () => {
    const base = { version: 1, projectName: "Demo", stages: [{ id: "step-1", title: "Step 1", files: [{ name: "index.html", lang: "html", content: "<h1>Demo</h1>" }] }] };
    expect(parseCodeStudioLectureDemo(base).stages).toHaveLength(1);
    expect(() => parseCodeStudioLectureDemo({ ...base, stages: [{ ...base.stages[0], files: [{ name: "../secret.js", lang: "js", content: "x" }] }] })).toThrow(/Invalid source file/);
    expect(() => parseCodeStudioLectureDemo({ ...base, stages: [{ ...base.stages[0], files: [{ name: "image.png", lang: "html", content: "data:text/html,<script>" }] }] })).toThrow(/Invalid source file/);
  });
});
