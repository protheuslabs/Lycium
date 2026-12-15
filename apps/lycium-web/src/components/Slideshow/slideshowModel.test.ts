import { describe, expect, it } from "vitest";
import { createObject, type BlackboardAsset } from "../Blackboard/blackboardModel";
import { addBulletsToText, captureSlideshowClipboard, createSlide, createSlideshowDocument, orderSlideshowObjects, parseSlideshow, pasteSlideshowClipboard, preserveLockedSlideshowObjects, reconcileTextRuns, resizeSlideshowObjectFromHandle, stabilizeSlidePreview, type SlideshowObject } from "./slideshowModel";
import { commitHistory, createHistory, undoHistory } from "../Sandbox/documentHistory";
import { resolveLectureApplicationConfig } from "./lectureScene";
import { STARTER_MOLECULE } from "../Molecule/moleculeModel";
import { particlePreset } from "../Particle/particleModel";

describe("Slideshow editing model", () => {
  it("normalizes standalone documents without course association metadata", () => {
    const { courseAssociation: _association, ...standalone } = createSlideshowDocument("Independent review");
    expect(parseSlideshow(standalone).courseAssociation).toEqual({ courseId: "", lessonId: "", resourceIds: [] });
  });

  it("stabilizes preview identities across independently generated template slides", () => {
    const first = createSlide("title-content", "A lesson"), second = createSlide("title-content", "A lesson");
    expect(first.id).not.toBe(second.id);
    const firstPreview = stabilizeSlidePreview(first, "academic"), secondPreview = stabilizeSlidePreview(second, "academic");
    expect(firstPreview).toEqual(secondPreview);
    expect(firstPreview.objects.map(object => object.id)).toEqual(["preview-academic-object-0", "preview-academic-object-1"]);
  });

  it("keeps unaffected rich text runs and gives inserted text default formatting", () => {
    expect(reconcileTextRuns("bold plain", "bold new plain", [{ text: "bold", bold: true }, { text: " plain" }])).toEqual([
      { text: "bold", bold: true }, { text: " " }, { text: "new " }, { text: "plain" },
    ]);
  });

  it("adds bullets without discarding existing formatting runs", () => {
    const result = addBulletsToText("First\nSecond", [{ text: "First", bold: true }, { text: "\nSecond", italic: true }]);
    expect(result.text).toBe("• First\n• Second");
    expect(result.runs?.map(run => run.text).join("")).toBe(result.text);
    expect(result.runs).toContainEqual({ text: "First", bold: true });
    expect(result.runs).toContainEqual({ text: "Second", italic: true });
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

  it("renders lower layers before higher layers", () => {
    const low = { ...createObject("rectangle", { x: 0, y: 0 }), id: "low", instanceId: "i-low", lineageId: "l-low", layer: 2 } as SlideshowObject;
    const high = { ...createObject("ellipse", { x: 0, y: 0 }), id: "high", instanceId: "i-high", lineageId: "l-high", layer: 9 } as SlideshowObject;
    expect(orderSlideshowObjects([high, low]).map(object => object.id)).toEqual(["low", "high"]);
  });

  it("preserves locked objects against edits and deletion until explicitly unlocked", () => {
    const slide = createSlide("blank");
    const locked = { ...createObject("image", { x: 0, y: 0, assetId: "pdf-background", locked: true }), id: "pdf-bg", instanceId: "instance", lineageId: "lineage" } as SlideshowObject;
    const editable = { ...createObject("text", { x: 20, y: 20, text: "Caption" }), id: "caption", instanceId: "caption-instance", lineageId: "caption-lineage" } as SlideshowObject;
    const previous = { ...slide, objects: [locked, editable] };
    const attemptedEdit = { ...previous, objects: [{ ...locked, x: 90 }, editable] };
    expect(preserveLockedSlideshowObjects(previous, attemptedEdit).objects[0]).toEqual(locked);
    expect(preserveLockedSlideshowObjects(previous, { ...previous, objects: [editable] }).objects[0]).toEqual(locked);
    expect(preserveLockedSlideshowObjects(previous, { ...previous, objects: [editable] }, [locked.id]).objects).toEqual([editable]);
  });

  it("keeps a scientific illustration replacement as one undoable edit", () => {
    const original = { illustration: "before", placement: { x: 120, y: 80 } };
    const replacement = { illustration: "after", placement: original.placement };
    const history = commitHistory(createHistory(original), replacement);
    expect(history.present).toEqual(replacement);
    expect(undoHistory(history).present).toEqual(original);
  });

  it("resolves authored application cues for direct forward and reverse sentence seeks", () => {
    const document = createSlideshowDocument("Water scene"), slide = document.slides[0]!;
    const style = { stroke: "#18345a", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid" as const, fontSize: 36, fontWeight: 600 as const, fontFamily: "sans-serif" as const, textAlign: "left" as const };
    const app: SlideshowObject = { id: "water", instanceId: "water-instance", lineageId: "water-lineage", type: "slide-application", applicationId: "molecule-studio", x: 0, y: 0, width: 1280, height: 720, rotation: 0, layer: 1, locked: true, interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false }, style, config: { moleculeDocument: STARTER_MOLECULE } };
    const first = { ...structuredClone(STARTER_MOLECULE), atoms: [{ ...STARTER_MOLECULE.atoms[0]!, x: 20 }] };
    const second = { ...structuredClone(STARTER_MOLECULE), atoms: [{ ...STARTER_MOLECULE.atoms[0]!, x: 80 }] };
    slide.objects = [app];
    slide.notes = "Start with oxygen. Add the first bond. Finish the water shape.";
    slide.lecture = { sentences: [{ id: "oxygen", text: "Start with oxygen. " }, { id: "bond", text: "Add the first bond. " }, { id: "water", text: "Finish the water shape." }], cues: [
      { sentenceId: "oxygen", targetLineageId: "water-lineage", state: { moleculeDocument: first } },
      { sentenceId: "bond", targetLineageId: "water-lineage", state: { moleculeDocument: second } },
    ] };
    expect(resolveLectureApplicationConfig(slide, 0).get("water-lineage")?.moleculeDocument).toEqual(first);
    expect(resolveLectureApplicationConfig(slide, 2).get("water-lineage")?.moleculeDocument).toEqual(second);
    expect(resolveLectureApplicationConfig(slide, 0).get("water-lineage")?.moleculeDocument).toEqual(first);
    expect(parseSlideshow(document).slides[0]?.lecture?.sentences.map(item => item.text).join("")).toBe(slide.notes);
  });

  it("reconstructs Code Studio demo steps from sentence cues when seeking", () => {
    const document = createSlideshowDocument("Code changes"), slide = document.slides[0]!;
    const style = { stroke: "#18345a", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid" as const, fontSize: 24, fontWeight: 400 as const, fontFamily: "sans-serif" as const, textAlign: "left" as const };
    const demo: SlideshowObject = { id: "code-demo", instanceId: "code-instance", lineageId: "code-lineage", type: "slide-application", applicationId: "code-studio-demo", config: { artifactId: "123e4567-e89b-42d3-a456-426614174000", title: "Counter", stageCount: 3, stageIndex: 0 }, interactionMode: "readonly", permissions: { allowInteraction: false, allowAssistance: false }, x: 0, y: 0, width: 1280, height: 720, rotation: 0, layer: 0, locked: false, style };
    slide.objects = [demo];
    slide.notes = "Start with zero. Add the increment. Finish the counter.";
    slide.lecture = { sentences: [{ id: "start", text: "Start with zero. " }, { id: "change", text: "Add the increment. " }, { id: "finish", text: "Finish the counter." }], cues: [
      { sentenceId: "start", targetLineageId: "code-lineage", operation: { type: "code-demo-step", stageIndex: 0 } },
      { sentenceId: "change", targetLineageId: "code-lineage", operation: { type: "code-demo-step", stageIndex: 1 } },
      { sentenceId: "finish", targetLineageId: "code-lineage", operation: { type: "code-demo-step", stageIndex: 2 } },
    ] };
    expect(resolveLectureApplicationConfig(slide, 2).get("code-lineage")?.stageIndex).toBe(2);
    expect(resolveLectureApplicationConfig(slide, 0).get("code-lineage")?.stageIndex).toBe(0);
    expect(parseSlideshow(document).slides[0]?.lecture?.cues).toHaveLength(3);
    const invalid = structuredClone(document);
    invalid.slides[0]!.lecture!.cues[2]!.operation = { type: "code-demo-step", stageIndex: 3 };
    expect(() => parseSlideshow(invalid)).toThrow(/unsupported operation or target/);
  });

  it("preserves spoken and caption overrides independently of canonical notes", () => {
    const document = createSlideshowDocument("Scientific pronunciation"), slide = document.slides[0]!;
    slide.notes = "The sample is H₂O.";
    slide.lecture = { sentences: [{ id: "water", text: slide.notes, spokenText: "The sample is water.", captionText: "The sample is H₂O, water." }], cues: [] };
    expect(parseSlideshow(document).slides[0]?.lecture?.sentences[0]).toEqual(slide.lecture.sentences[0]);
    for (const field of ["spokenText", "captionText"] as const) {
      const invalid = structuredClone(document);
      invalid.slides[0]!.lecture!.sentences[0]![field] = " ".repeat(1);
      expect(() => parseSlideshow(invalid)).toThrow(/invalid or duplicate lecture sentence/);
      invalid.slides[0]!.lecture!.sentences[0]![field] = "x".repeat(20_001);
      expect(() => parseSlideshow(invalid)).toThrow(/invalid or duplicate lecture sentence/);
    }
  });

  it("replays Particle Studio sentence operations in order from a stable seeded document",()=>{
    const document=createSlideshowDocument("Diffusion scene"),slide=document.slides[0]!,style={stroke:"transparent",fill:"transparent",strokeWidth:0,opacity:1,dash:"solid" as const,fontSize:24,fontWeight:400 as const,fontFamily:"sans-serif" as const,textAlign:"left" as const};
    const app:SlideshowObject={id:"particles",instanceId:"particles-instance",lineageId:"particles-lineage",type:"slide-application",applicationId:"particle-studio",x:0,y:0,width:1280,height:720,rotation:0,layer:0,locked:false,interactionMode:"readonly",permissions:{allowInteraction:false,allowAssistance:false},style,config:{particleDocument:particlePreset("diffusion")}};
    slide.objects=[app];slide.notes="Watch the gases move. Remove the divider. Observe the mixing.";
    slide.lecture={sentences:[{id:"watch",text:"Watch the gases move. "},{id:"open",text:"Remove the divider. "},{id:"mix",text:"Observe the mixing."}],cues:[{sentenceId:"watch",targetLineageId:"particles-lineage",operation:{type:"particle",command:{type:"play"}}},{sentenceId:"open",targetLineageId:"particles-lineage",operation:{type:"particle",command:{type:"set-divider",enabled:false}}},{sentenceId:"mix",targetLineageId:"particles-lineage",operation:{type:"particle",command:{type:"advance",steps:600}}}]};
    expect(resolveLectureApplicationConfig(slide,0).get("particles-lineage")?.particleSequence).toEqual([{type:"play"}]);
    expect(resolveLectureApplicationConfig(slide,2).get("particles-lineage")?.particleSequence).toEqual([{type:"play"},{type:"set-divider",enabled:false},{type:"advance",steps:600}]);
    expect(()=>parseSlideshow(document)).not.toThrow();
    slide.lecture!.cues[2]!.operation={type:"particle",command:{type:"advance",steps:100001}};
    expect(()=>parseSlideshow(document)).toThrow(/unsupported operation|valid authored Particle Studio document/);
  });

  it("rejects structured scripts that do not match notes and cues without a matching app", () => {
    const document = createSlideshowDocument("Invalid scene"), slide = document.slides[0]!;
    slide.lecture = { sentences: [{ id: "s1", text: "Different script." }], cues: [{ sentenceId: "s1", targetLineageId: "missing", state: { moleculeDocument: STARTER_MOLECULE } }] };
    expect(() => parseSlideshow(document)).toThrow(/concatenate exactly/);
    slide.notes = "Different script.";
    expect(() => parseSlideshow(document)).toThrow(/unknown sentence or application/);
  });
});
