import { describe, expect, it } from "vitest";
import { computeCropAndScale, normalizeRect, orderRedactionLayers } from "./imageRedactorModel";

describe("image redactor model", () => {
  it("computes aspect-locked centered crop and scaled dimensions cleanly", () => {
    const crop = computeCropAndScale(2000, 1000, "1:1", 500);
    expect(crop).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000, outWidth: 500, outHeight: 500 });
    const wide = computeCropAndScale(1000, 1000, "16:9", 1600);
    expect(wide.sw).toBe(1000);
    expect(wide.sh).toBe(563);
  });

  it("normalizes and clamps drag coordinates to 0..1", () => {
    expect(normalizeRect(0.8, 0.9, -0.2, 0.1)).toEqual({ x: 0, y: 0.1, width: 0.8, height: 0.8 });
  });
});

it("bounds both output axes while preserving narrow portrait crops", () => {
  expect(computeCropAndScale(1000, 10000, "free", 1600)).toMatchObject({ outWidth: 410, outHeight: 4096 });
  expect(computeCropAndScale(10000, 1000, "free", NaN)).toMatchObject({ outWidth: 4096, outHeight: 410 });
  expect(computeCropAndScale(1, 10, "16:9", 1600)).toMatchObject({ sh: 1, outHeight: 1 });
});

it("keeps opaque redactions above later mosaics without changing ordering within each layer", () => {
  const layers = [{ id: "solid", mode: "blackout" as const }, { id: "mosaic1", mode: "pixelate" as const }, { id: "mosaic2", mode: "pixelate" as const }];
  expect(orderRedactionLayers(layers).map(layer => layer.id)).toEqual(["mosaic1", "mosaic2", "solid"]);
  expect(layers[0]?.id).toBe("solid");
});
