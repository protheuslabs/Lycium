import { describe, expect, it } from "vitest";
import { createFaviconSvg, faviconFontSize } from "./faviconModel";

describe("favicon SVG model", () => {
  it("creates a vector icon with a selectable shape", () => {
    expect(createFaviconSvg("L", "#2563eb", "#ffffff", "circle")).toContain('<circle cx="32" cy="32" r="32"');
  });
  it("escapes user glyph text and rejects invalid inputs", () => {
    expect(createFaviconSvg("<&", "#2563eb", "#ffffff", "rounded")).toContain("&lt;&amp;");
    expect(() => createFaviconSvg("", "#000000", "#ffffff", "square")).toThrow(/Enter a letter/);
    expect(() => createFaviconSvg("A", "red", "#ffffff", "square")).toThrow(/six-digit/);
  });
});

it("scales two initials without shrinking a single grapheme", () => {
  expect(faviconFontSize("W", 64)).toBe(36);
  expect(faviconFontSize("👩‍💻", 64)).toBe(36);
  expect(faviconFontSize("WW", 64)).toBe(24);
  expect(createFaviconSvg("WW", "#000000", "#ffffff", "square")).toContain('font-size="24"');
});
