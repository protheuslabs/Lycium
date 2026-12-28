import { describe, expect, it } from "vitest";
import { createFaviconSvg, faviconGlyph } from "./faviconModel";
import { resizedImageDimensions } from "./imageConverterModel";

describe("image sizing", () => {
  it("keeps the source proportions", () => {
    expect(resizedImageDimensions(400, 300, "200")).toEqual({ width: 200, height: 150 });
    expect(resizedImageDimensions(2, 3, "1")).toEqual({ width: 1, height: 2 });
  });
  it("rejects empty, fractional, unbounded and excessively tall output", () => {
    for (const width of ["", "1.5", "8001", "Infinity", "0"]) expect(() => resizedImageDimensions(1, 1, width)).toThrow(/whole width/);
    expect(() => resizedImageDimensions(100, 900, "8000")).toThrow(/browser image limit/);
  });
});
describe("favicon glyph", () => {
  it("uses grapheme clusters consistently for preview and SVG", () => {
    expect(faviconGlyph(" 👩‍💻🚀ABC ")).toBe("👩‍💻🚀");
    expect(createFaviconSvg(" 👩‍💻🚀ABC ", "#ffffff", "#000000", "rounded")).toContain(">👩‍💻🚀</text>");
    expect(faviconGlyph("   ")).toBe("");
  });
});
