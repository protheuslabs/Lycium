import { describe, expect, it } from "vitest";
import { imageConversionDimensions } from "./imageConversionDimensions";

describe("image conversion maximum edge", () => {
  it("fits landscape and portrait without stretching", () => {
    expect(imageConversionDimensions(800, 400, "640")).toEqual({ width: 640, height: 320 });
    expect(imageConversionDimensions(400, 800, "640")).toEqual({ width: 320, height: 640 });
  });
  it("does not upscale and keeps the original option", () => {
    expect(imageConversionDimensions(100, 50, "640")).toEqual({ width: 100, height: 50 });
    expect(imageConversionDimensions(1024, 768, "original")).toEqual({ width: 1024, height: 768 });
  });
  it("retains at least one pixel on thin images", () => {
    expect(imageConversionDimensions(3000, 1, "640")).toEqual({ width: 640, height: 1 });
  });
});
