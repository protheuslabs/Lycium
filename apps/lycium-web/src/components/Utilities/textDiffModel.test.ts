import { describe, expect, it } from "vitest";
import { compareTextLines, formatDiffReport } from "./textDiffModel";
describe("line diff", () => {
  it("aligns insertions and deletions without shifting following common lines", () => {
    expect(compareTextLines("A\nB\nC\nD", "X\nA\nC\nD")).toEqual([
      {kind:"added",text:"X",newLine:1},
      {kind:"unchanged",text:"A",oldLine:1,newLine:2},
      {kind:"removed",text:"B",oldLine:2},
      {kind:"unchanged",text:"C",oldLine:3,newLine:3},
      {kind:"unchanged",text:"D",oldLine:4,newLine:4},
    ]);
  });
  it("distinguishes empty text and blank lines and normalizes CRLF", () => {
    expect(compareTextLines("", "\n").map(r => r.kind)).toEqual(["added", "added"]);
    expect(compareTextLines("A\r\nB", "A\nB").map(r => r.kind)).toEqual(["unchanged","unchanged"]);
  });
  it("does not allocate an unbounded comparison table", () => {
    const many = "line\n".repeat(1200);
    expect(() => compareTextLines(many, many)).toThrow(/too large/);
  });
  it("formats added and removed rows with line references for copying", () => {
    expect(formatDiffReport(compareTextLines("old", "new"))).toContain("−    1 │ old\n+    1 │ new");
  });
});
