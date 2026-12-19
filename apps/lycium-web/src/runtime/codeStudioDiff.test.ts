import { expect, it } from "vitest";
import { compareStudioText } from "./codeStudioDiff";

it("shows additions and removals around unchanged lines", () => {
  expect(compareStudioText("a\nb\nc", "a\nx\nc")).toEqual([
    { kind: "same", text: "a" }, { kind: "removed", text: "b" },
    { kind: "added", text: "x" }, { kind: "same", text: "c" },
  ]);
});
it("bounds comparison work on large files", () => {
  const lines = Array(600).fill("line").join("\n");
  expect(compareStudioText(lines, lines + "changed")).toHaveLength(1200);
});
