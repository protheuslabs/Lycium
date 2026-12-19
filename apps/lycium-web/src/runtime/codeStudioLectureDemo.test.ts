import { describe, expect, it } from "vitest";
import { buildCodeStudioLectureDemo, compareDemoStageFiles, demoStageProject, parseCodeStudioLectureDemo, parseDemoEdits, restrictLecturePreview } from "./codeStudioLectureDemo";

it("copies the selected stage into an independent project", () => {
  const demo = buildCodeStudioLectureDemo({ name: "Example", files: [{ name: "main.js", lang: "js", content: "original" }] }, []);
  const project = demoStageProject(demo, 0, "new-id");
  expect(project.id).toBe("new-id");
  project.files[0]!.content = "changed";
  expect(demo.stages[0]!.files[0]!.content).toBe("original");
  expect(() => demoStageProject(demo, 2, "bad")).toThrow();
});

it("restores only authored files and bounds saved learner edits", () => {
  const demo = buildCodeStudioLectureDemo({ name: "Example", files: [{ name: "main.js", lang: "js", content: "original" }] }, []);
  const id = demo.stages[0]!.id;
  expect(parseDemoEdits({ [id]: { "main.js": "edited", "../other": "bad" }, unknown: { "main.js": "bad" } }, demo))
    .toEqual({ [id]: { "main.js": "edited" } });
  expect(() => parseDemoEdits({ [id]: { "main.js": "x".repeat(2 * 1024 * 1024 + 1) } }, demo)).toThrow(/exceeds/);
  expect(demo.stages[0]!.files[0]!.content).toBe("original");
});

it("places the network policy before authored scripts in lecture previews", () => {
  const html = restrictLecturePreview("<!doctype html><html><head><script>run()</script></head><body></body></html>");
  expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<script>"));
  expect(html).toContain("connect-src 'none'");
  expect(html).toContain("worker-src 'none'");
  expect(html).not.toContain("unsafe-eval");
});

it("compares added, removed and modified source files between lecture steps", () => {
  const file = (name: string, content: string) => ({ name, content, lang: "js" });
  expect(compareDemoStageFiles([file("a.js", "old"), file("b.js", "gone")], [file("a.js", "new"), file("c.js", "added")])).toEqual([
    { name: "a.js", kind: "modified", before: "old", after: "new" },
    { name: "b.js", kind: "removed", before: "gone", after: "" },
    { name: "c.js", kind: "added", before: "", after: "added" },
  ]);
});

describe("Code Studio lecture demos", () => {
  it("preserves audio and video assets without accepting executable data URLs", () => {
    const files = [
      { name: "index.html", lang: "html", content: "<audio src='audio/clip.mp3'></audio>" },
      { name: "audio/clip.mp3", lang: "js", content: "data:audio/mpeg;base64,YWJj" },
      { name: "video/clip.mp4", lang: "js", content: "data:video/mp4;base64,YWJj" },
    ];
    const demo = buildCodeStudioLectureDemo({ name: "Media", files }, []);
    expect(parseCodeStudioLectureDemo(demo).stages[0]?.assets).toEqual(files.slice(1));
    expect(() => parseCodeStudioLectureDemo({ ...demo, stages: [{ ...demo.stages[0], assets: [{ name: "evil.html", content: "data:text/html;base64,YWJj" }] }] })).toThrow(/asset/);
  });
  it("preserves approved binary assets and dependencies in each lecture stage", () => {
    const project = { name: "Image demo", packages: ["react@19.1.0"], browserPackageLock: { react: { requested: "19.1.0", version: "19.1.0", dependencies: { scheduler: "^0.26.0" }, peerDependencies: { example: "^1.0.0" } } }, files: [
      { name: "index.html", lang: "html", content: "<img src='photo.png'>" },
      { name: "photo.png", lang: "js", content: "data:image/png;base64,YWJj" },
    ] };
    const demo = buildCodeStudioLectureDemo(project, []);
    expect(demo.stages[0]).toMatchObject({ packages: ["react@19.1.0"], assets: [project.files[1]] });
    expect(demo.stages[0]?.packageLock).toEqual(project.browserPackageLock);
    expect(parseCodeStudioLectureDemo(demo).stages[0]?.packageLock).toEqual(project.browserPackageLock);
    expect(() => parseCodeStudioLectureDemo({ ...demo, stages: [{ ...demo.stages[0], assets: [{ name: "../x.png", content: "data:image/png;base64,YWJj" }] }] })).toThrow(/asset/);
  });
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
