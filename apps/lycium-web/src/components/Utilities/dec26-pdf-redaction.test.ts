import { describe, expect, it } from "vitest";
import { computeCropAndScale, cropRectToSource, sourceRectToCrop } from "./imageRedactorModel";

describe("redaction crop coordinates", () => {
  it("anchors the same source area across narrower and wider crops", () => {
    const free = computeCropAndScale(2000, 1000, "free", 1600);
    const square = computeCropAndScale(2000, 1000, "1:1", 700);
    const source = cropRectToSource({ x: 0.25, y: 0.2, width: 0.25, height: 0.5 }, free);
    expect(sourceRectToCrop(source, square)).toEqual({ x: 0, y: 0.2, width: 0.5, height: 0.5 });
    expect(sourceRectToCrop(source, free)).toEqual({ x: 0.25, y: 0.2, width: 0.25, height: 0.5 });
  });
  it("omits clipped-away boxes instead of drawing them on unrelated content", () => {
    const square = computeCropAndScale(2000, 1000, "1:1", 700);
    expect(sourceRectToCrop({ x: 0, y: 0, width: 200, height: 200 }, square)).toBeNull();
  });
});
