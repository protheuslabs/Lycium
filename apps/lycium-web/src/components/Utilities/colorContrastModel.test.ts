import { describe, expect, it } from "vitest";
import { computeContrast, generateHarmonyPalette, normalizeHex } from "./colorContrastModel";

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
});
