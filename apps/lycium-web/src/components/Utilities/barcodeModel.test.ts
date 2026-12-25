import { describe, expect, it } from "vitest";
import { encodeCode39, code39Checksum } from "./barcodeModel";

describe("Code 39 barcode model", () => {
  it("adds start and stop symbols and produces alternating bar and space elements", () => {
    const encoded = encodeCode39("lycium-26");
    expect(encoded[0]?.bar).toBe(true);
    expect(encoded.at(-1)?.bar).toBe(true);
    expect(encoded.every((item, index) => item.width > 0 && (index === 0 || item.x === encoded[index - 1]!.x + encoded[index - 1]!.width))).toBe(true);
    expect(encoded.filter(item => item.bar).length).toBeGreaterThan(10);
    expect(encoded.at(-1)!.x + encoded.at(-1)!.width).toBeGreaterThan(0);
  });
  it("rejects characters outside the Code 39 repertoire", () => {
    expect(() => encodeCode39("Lycium ✓")).toThrow(/supports A–Z/);
  });
  it("preserves boundary spaces and rejects Unicode casing substitutions", () => {
    expect(encodeCode39(" A ").length).toBe(encodeCode39("A").length + 20);
    expect(code39Checksum(" A ")).not.toBe(code39Checksum("A"));
    expect(() => encodeCode39("ß")).toThrow(/supports A–Z/);
  });
});
