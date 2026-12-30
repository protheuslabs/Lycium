import { describe, expect, it } from "vitest";
import { captureRemoval, eventPlanFilename, restoreRemoval, restoreRemovals } from "./localListUndo";

describe("local list recovery", () => {
  const a = { id: "a", done: true }, b = { id: "b", done: false }, c = { id: "c", done: true }, d = { id: "d", done: false };
  it("restores a complete record between surviving neighbors, without dropping later additions", () => {
    const removed = captureRemoval([a, b, c], b);
    expect(restoreRemoval([d, a, c], removed)).toEqual([d, a, b, c]);
    expect(restoreRemoval([a, b, c], removed)).toEqual([a, b, c]);
  });
  it("reverses multiple deletions using saved neighbor identities", () => {
    expect(restoreRemovals([d, c], [captureRemoval([a, b, c], b), captureRemoval([a, c], a)])).toEqual([d, a, b, c]);
  });
  it("preserves Unicode titles and has a real fallback for punctuation-only event names", () => {
    expect(eventPlanFilename(" 東京 / café ")).toBe("東京-café.md");
    expect(eventPlanFilename("!!")).toBe("event-plan.md");
  });
});
