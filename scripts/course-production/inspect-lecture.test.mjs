import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectLecture } from "./inspect-lecture.mjs";

test("flags missing narration and unresolved cues", () => {
  const report = inspectLecture({ slides: [{ id: "s", notes: "", objects: [], lecture: {
    sentences: [{ id: "a", text: "Hello" }], cues: [{ sentenceId: "missing", targetLineageId: "missing" }]
  } }] });
  assert.equal(report.issues.filter(issue => issue.severity === "error").length, 3);
});
test("treats layout warnings as review candidates", () => {
  const report = inspectLecture({ sourceReferences: ["source"], slides: [{ id: "s", notes: "Hello", objects: [
    { id: "text", type: "text", x: 0, y: 0, width: 100, height: 20, style: { fontSize: 12 } }
  ] }] });
  assert.equal(report.issues[0].severity, "warning");
});
