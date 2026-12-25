import { describe, expect, it } from "vitest";
import { imagePdfLayout } from "./imageToPdfModel";

describe("printable image PDF page layout", () => {
  it("retains fit-to-image dimensions and optionally pads each side", () => {
    expect(imagePdfLayout(200, 100, "fit", "portrait", 0)).toEqual({ pageWidth: 200, pageHeight: 100, x: 0, y: 0, width: 200, height: 100 });
    expect(imagePdfLayout(200, 100, "fit", "landscape", 18)).toEqual({ pageWidth: 236, pageHeight: 136, x: 18, y: 18, width: 200, height: 100 });
  });
  it("centers the image without distortion on a portrait or landscape standard page", () => {
    expect(imagePdfLayout(200, 100, "letter", "portrait", 36)).toEqual({ pageWidth: 612, pageHeight: 792, x: 36, y: 261, width: 540, height: 270 });
    const layout = imagePdfLayout(100, 200, "a4", "landscape", 72);
    expect(layout.pageWidth).toBe(841.89);
    expect(layout.pageHeight).toBe(595.28);
    expect(layout.width / layout.height).toBeCloseTo(0.5);
    expect(layout.y).toBeCloseTo(72);
    expect(layout.x).toBeGreaterThan(72);
  });
  it("automatically chooses orientation per source image", () => {
    expect(imagePdfLayout(200, 100, "letter", "auto", 0).pageWidth).toBe(792);
    expect(imagePdfLayout(100, 200, "letter", "auto", 0).pageWidth).toBe(612);
  });
});
