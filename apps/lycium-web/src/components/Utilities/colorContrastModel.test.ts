import { describe, expect, it } from "vitest";
import { computeContrast, generateHarmonyPalette, normalizeHex, simulateColorVision, suggestAaForeground } from "./colorContrastModel";

describe("color contrast model", () => {
  it("normalizes hex codes and computes exact WCAG luminance contrast ratios", () => {
    expect(normalizeHex("#abc")).toBe("#aabbcc");
    expect(normalizeHex("invalid")).toBeNull();
    const bw = computeContrast("#000000", "#ffffff");
    expect(bw.ratio).toBeCloseTo(21, 5);
    expect(bw.aaaNormal).toBe(true);
    const low = computeContrast("#777777", "#888888");
    expect(low.aaNormal).toBe(false);
  });

  it("generates complementary, triadic, and analogous palettes", () => {
    expect(generateHarmonyPalette("#ff0000", "complementary")).toEqual(["#ff0000", "#00ffff"]);
    expect(generateHarmonyPalette("#ff0000", "triadic")).toHaveLength(3);
  });

  it("simulates published full-severity color-vision previews in linear sRGB", () => {
    expect(simulateColorVision("#fff", "protanopia")).toBe("#ffffff");
    expect(simulateColorVision("#000", "tritanopia")).toBe("#000000");
    expect(simulateColorVision("#ff0000", "normal")).toBe("#ff0000");
    expect(simulateColorVision("#ff0000", "protanopia")).not.toBe("#ff0000");
    const gray = simulateColorVision("#e74c3c", "grayscale");
    expect(gray.slice(1, 3)).toBe(gray.slice(3, 5));
    expect(gray.slice(3, 5)).toBe(gray.slice(5, 7));
    expect(() => simulateColorVision("not-a-color", "deuteranopia")).toThrow("valid 3- or 6-digit hex");
  });
});

it("preserves the exact input color in its own harmony palette", () => {
  expect(generateHarmonyPalette("#123456", "triadic")[0]).toBe("#123456");
  expect(generateHarmonyPalette("#abc", "analogous")[1]).toBe("#aabbcc");
});
it("suggests a passing tint or shade without changing already passing pairs", () => {
  for (const [fg, bg] of [["#888888", "#ffffff"], ["#555555", "#000000"], ["#1c83e3", "#aaaaaa"]]) {
    const suggestion = suggestAaForeground(fg, bg);
    expect(suggestion).not.toBeNull();
    expect(computeContrast(suggestion!, bg).aaNormal).toBe(true);
  }
  expect(suggestAaForeground("#000", "#fff")).toBeNull();
});
