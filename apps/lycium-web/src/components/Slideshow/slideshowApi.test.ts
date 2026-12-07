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
  it("inserts validated video references and rejects unsafe URLs and invalid clips",()=>{
    const document=createSlideshowDocument(),slideId=document.slides[0]!.id,api=new SlideshowApi(document);
    const added=api.execute({operation:"insertVideo",slideId,videoReference:{url:"https://media.example/lesson.mp4",title:"Lesson",mode:"excerpt",startSeconds:750,endSeconds:855}});
    expect(added.ok).toBe(true); expect(added.document.slides[0]!.objects.find(item=>item.type==="slide-video")).toMatchObject({type:"slide-video",videoReference:{startSeconds:750,endSeconds:855}});
    expect(api.execute({operation:"insertVideo",slideId,videoReference:{url:"https://media.example/another.mp4",title:"Second clip",mode:"full"}}).ok).toBe(false);
    expect(api.execute({operation:"insertVideo",slideId,videoReference:{url:"javascript:alert(1)",title:"bad",mode:"full"}}).ok).toBe(false);
    expect(api.execute({operation:"insertVideo",slideId,videoReference:{url:"https://media.example/a.mp4",title:"bad bounds",mode:"excerpt",startSeconds:855,endSeconds:750}}).ok).toBe(false);
  });
  it("shares lock-preserving slide replacement with human editor commands", () => {
    const document = createSlideshowDocument(), slide = document.slides[0]!;
    const locked = { ...createObject("rectangle", { x: 4, y: 5, width: 20, height: 20, locked: true }), id: "fixed", instanceId: "fixed-instance", lineageId: "fixed-lineage" };
    slide.objects = [locked as typeof slide.objects[number]];
    const api = new SlideshowApi(document);
    const changed = { ...slide, objects: [] };
    const result = api.execute({ operation: "replaceSlide", slide: changed });
    expect(result.ok).toBe(true);
    expect(result.document.slides[0]!.objects.map(item => item.id)).toContain("fixed");
    expect(api.execute({ operation: "replaceSlide", slide: { ...changed, objects: [{ ...locked, x: 400 } as typeof locked] } }).document.slides[0]!.objects[0]!.x).toBe(4);
  });

  it("validates and inserts source-backed scientific visuals through the same command API", () => {
    const document = createSlideshowDocument(), api = new SlideshowApi(document), slideId = document.slides[0]!.id;
    const result = api.execute({ operation: "insertSourceVisual", slideId, sourceTool: "periodic-table", title: "Periodic Table", sourceDocument: { schema: "chemistry-core-elements-v1" }, svg: '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"></svg>', width: 12, height: 12 });
    expect(result.ok).toBe(true);
    expect(result.document.slides[0]!.objects.find(item => item.type === "slide-instrument")).toMatchObject({ type: "slide-instrument", sourceTool: "periodic-table" });
    expect(result.document.assets).toHaveLength(1);
  });

  it("inserts Molecule Studio as an interactive native application with a reproducible document", () => {
    const document = createSlideshowDocument(), slideId = document.slides[0]!.id, api = new SlideshowApi(document);
    const moleculeDocument = { version: 1, atoms: [{ id: "h-1", element: "H", formalCharge: 0, lonePairs: 0, x: 0, y: 0 }], bonds: [] };
    const inserted = api.execute({ operation: "insertApplication", slideId, applicationId: "molecule-studio", config: { moleculeDocument } });
    expect(inserted.ok).toBe(true);
    expect(inserted.document.slides[0]!.objects.find(object => object.type === "slide-application")).toMatchObject({ applicationId: "molecule-studio", interactionMode: "interactive", config: { moleculeDocument } });
    const invalid = api.execute({ operation: "insertApplication", slideId, applicationId: "molecule-studio", config: {}, interactionMode: "unknown" as "interactive" });
    expect(invalid.ok).toBe(false);
  });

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
