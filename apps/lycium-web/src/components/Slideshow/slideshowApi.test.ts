import { describe, expect, it } from "vitest";
import { createObject } from "../Blackboard/blackboardModel";
import { createSlideshowDocument, createSlide } from "./slideshowModel";
import { slideshowSlideSvg } from "./slideshowApi";
import { SlideshowApi } from "./slideshowApi";

describe("Slideshow SVG export", () => {
  it("renders rich text marks and escapes run contents", () => {
    const document = createSlideshowDocument();
    const slide = createSlide("blank");
    const text = { ...createObject("text", { text: "A&B", x: 10, y: 20 }), id: "rich-text", instanceId: "instance", lineageId: "lineage", runs: [{ text: "A", bold: true }, { text: "&B", italic: true, underline: true }] };
    slide.objects = [text as typeof slide.objects[number]];
    document.slides = [slide];
    const svg = slideshowSlideSvg(document, slide.id);
    expect(svg).toContain("font-weight:700");
    expect(svg).toContain("font-style:italic;text-decoration:underline;");
    expect(svg).toContain("&amp;B");
  });
});

describe("Slideshow agent lock enforcement", () => {
  it("rejects updates and deletion of locked slide backgrounds", () => {
    const document = createSlideshowDocument(), slide = createSlide("blank");
    const background = { ...createObject("image", { x: 0, y: 0, width: 1280, height: 720, assetId: "pdf-page", locked: true }), id: "locked-page", instanceId: "locked-instance", lineageId: "locked-lineage" };
    slide.objects = [background as typeof slide.objects[number]];
    document.slides = [slide]; document.assets = [{ id: "pdf-page", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,AA==", width: 1, height: 1 }];
    const api = new SlideshowApi(document);
    const update = api.execute({ operation: "updateObject", slideId: slide.id, objectId: background.id, patch: { x: 200 } });
    expect(update.ok).toBe(false);
    expect(update.document.slides[0]!.objects[0]!.x).toBe(0);
    const deletion = api.execute({ operation: "deleteObject", slideId: slide.id, objectId: background.id });
    expect(deletion.ok).toBe(false);
    expect(deletion.document.slides[0]!.objects).toHaveLength(1);
  });

  it("allows agents to explicitly unlock a background before editing it", () => {
    const document = createSlideshowDocument(), slide = createSlide("blank");
    const background = { ...createObject("image", { x: 0, y: 0, width: 1280, height: 720, assetId: "pdf-page", locked: true }), id: "locked-page", instanceId: "locked-instance", lineageId: "locked-lineage" };
    slide.objects = [background as typeof slide.objects[number]];
    document.slides = [slide]; document.assets = [{ id: "pdf-page", mimeType: "image/jpeg", dataUrl: "data:image/jpeg;base64,AA==", width: 1, height: 1 }];
    const api = new SlideshowApi(document);
    const unlocked = api.execute({ operation: "unlockObject", slideId: slide.id, objectId: background.id });
    expect(unlocked.ok).toBe(true);
    expect(unlocked.document.slides[0]!.objects[0]!.locked).toBe(false);
    const updated = api.execute({ operation: "updateObject", slideId: slide.id, objectId: background.id, patch: { x: 200 } });
    expect(updated.ok).toBe(true);
    expect(updated.document.slides[0]!.objects[0]!.x).toBe(200);
  });

  it("lets agents configure a validated slide transition", () => {
    const document = createSlideshowDocument(), slideId = document.slides[0]!.id;
    const api = new SlideshowApi(document);
    const result = api.execute({ operation: "setSlideTransition", slideId, transition: "fade" });
    expect(result.ok).toBe(true);
    expect(result.document.slides[0]!.transition).toBe("fade");
    const invalid = api.execute({ operation: "setSlideTransition", slideId, transition: "wipe" as "fade" });
    expect(invalid.ok).toBe(false);
  });

  it("lets agents update presentation title and theme", () => {
    const api = new SlideshowApi(createSlideshowDocument());
    const title = api.execute({ operation: "setPresentationTitle", title: "Atomic structure" });
    expect(title.ok).toBe(true);
    const theme = api.execute({ operation: "setPresentationTheme", theme: "midnight" });
    expect(theme.ok).toBe(true);
    expect(theme.document).toMatchObject({ title: "Atomic structure", theme: "midnight" });
    const invalid = api.execute({ operation: "setPresentationTitle", title: "x".repeat(201) });
    expect(invalid.ok).toBe(false);
  });
});
