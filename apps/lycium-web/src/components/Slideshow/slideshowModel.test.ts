import { describe, expect, it } from "vitest";
import { createObject, type BlackboardAsset } from "../Blackboard/blackboardModel";
import { captureSlideshowClipboard, pasteSlideshowClipboard, reconcileTextRuns, resizeSlideshowObjectFromHandle, type SlideshowObject } from "./slideshowModel";

describe("Slideshow editing model", () => {
  it("keeps unaffected rich text runs and gives inserted text default formatting", () => {
    expect(reconcileTextRuns("bold plain", "bold new plain", [{ text: "bold", bold: true }, { text: " plain" }])).toEqual([
      { text: "bold", bold: true }, { text: " " }, { text: "new " }, { text: "plain" },
    ]);
  });

  it("copies referenced assets and remaps their IDs on paste", () => {
    const asset: BlackboardAsset = { id: "asset-original", mimeType: "image/png", dataUrl: "data:image/png;base64,AA==", width: 2, height: 2 };
    const image = { ...createObject("image", { x: 10, y: 12, width: 40, height: 40, assetId: asset.id }), id: "image-1", instanceId: "instance-1", lineageId: "lineage-1" } as SlideshowObject;
    const packet = captureSlideshowClipboard([image], [asset]);
    const pasted = pasteSlideshowClipboard(packet);
    expect(pasted.assets).toHaveLength(1);
    expect(pasted.objects[0]).toMatchObject({ x: 34, y: 36, assetId: pasted.assets[0]!.id });
    expect(pasted.assets[0]!.id).not.toBe(asset.id);
  });

  it("keeps the opposite corner fixed when resizing a rotated object", () => {
    const object = { ...createObject("rectangle", { x: 120, y: 80, width: 160, height: 90 }), id: "shape", instanceId: "i", lineageId: "l", rotation: 37 } as SlideshowObject;
    const resized = resizeSlideshowObjectFromHandle(object, 230, 130, "se");
    const point = (value: SlideshowObject, x: number, y: number) => {
      const angle = value.rotation * Math.PI / 180, cx = value.width / 2, cy = value.height / 2;
      return { x: value.x + cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle), y: value.y + cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle) };
    };
    expect(point(resized, 0, 0).x).toBeCloseTo(point(object, 0, 0).x, 8);
    expect(point(resized, 0, 0).y).toBeCloseTo(point(object, 0, 0).y, 8);
  });
});
