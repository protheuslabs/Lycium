import { createBlackboardDocument, createObject, parseBlackboard, type BlackboardAsset, type BlackboardObject, type BlackboardStyle } from "../Blackboard/blackboardModel";

export type SlideLayout = "title" | "title-content" | "two-column" | "blank";
export type SlideInstrumentObject = { id: string; type: "slide-instrument"; x: number; y: number; width: number; height: number; rotation: number; layer: number; locked: boolean; groupId?: string; style: BlackboardStyle; assetId: string; sourceTool: "periodic-table" | "blackboard"; sourceDocument: unknown; renderOptions: Record<string, unknown>; instanceId: string; lineageId: string };
export type SlideshowObject = (BlackboardObject | SlideInstrumentObject) & { instanceId: string; lineageId: string };
export type SlideshowSlide = { id: string; title: string; layout: SlideLayout; background: string; notes: string; learningObjectives: string[]; objects: SlideshowObject[] };
export type SlideshowDocument = { version: 1; id: string; title: string; theme: "scientific-blue" | "midnight" | "paper"; slides: SlideshowSlide[]; assets: BlackboardAsset[]; courseAssociation: { courseId: string; lessonId: string; resourceIds: string[] } };
export type SlideshowBounds = { x: number; y: number; width: number; height: number };
export const SLIDE_SIZE = { width: 1280, height: 720 } as const;
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
const defaultStyle: Partial<BlackboardStyle> = { stroke: "#18345a", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 36, fontWeight: 600, fontFamily: "sans-serif", textAlign: "left" };

export function createSlide(layout: SlideLayout = "title-content", title = "Untitled slide"): SlideshowSlide {
  const objects: SlideshowObject[] = [];
  const addText = (text: string, x: number, y: number, width: number, height: number, size: number, weight: 400 | 600 | 700 = 600) => {
    const object = createObject("text", { x, y, width, height, text, style: { ...defaultStyle, fontSize: size, fontWeight: weight } });
    objects.push({ ...object, instanceId: uid("instance"), lineageId: uid("lineage") } as SlideshowObject);
  };
  if (layout !== "blank") addText(title, 84, layout === "title" ? 220 : 72, 1112, layout === "title" ? 106 : 72, layout === "title" ? 48 : 34, 700);
  if (layout === "title") addText("Add a subtitle", 88, 338, 1060, 68, 27, 400);
  if (layout === "title-content") addText("Add your content", 92, 180, 1070, 420, 25, 400);
  if (layout === "two-column") { addText("First idea", 92, 188, 510, 400, 25, 400); addText("Second idea", 676, 188, 510, 400, 25, 400); }
  return { id: uid("slide"), title, layout, background: "#ffffff", notes: "", learningObjectives: [], objects };
}

export function createSlideshowDocument(title = "Untitled presentation"): SlideshowDocument {
  const slide = createSlide("title", title);
  return { version: 1, id: uid("presentation"), title, theme: "scientific-blue", slides: [slide], assets: [], courseAssociation: { courseId: "", lessonId: "", resourceIds: [] } };
}

export function parseSlideshow(value: unknown): SlideshowDocument {
  if (!value || typeof value !== "object") throw new Error("Invalid Slideshow document.");
  const doc = value as Partial<SlideshowDocument>;
  if (doc.version !== 1 || typeof doc.id !== "string" || typeof doc.title !== "string" || !Array.isArray(doc.slides) || !Array.isArray(doc.assets) || !doc.courseAssociation) throw new Error("Unsupported Slideshow document.");
  if (doc.slides.length > 500 || doc.assets.length > 250) throw new Error("Presentation exceeds supported limits.");
  const slideIds = new Set<string>();
  for (const slide of doc.slides) {
    if (!slide || typeof slide.id !== "string" || slideIds.has(slide.id) || !Array.isArray(slide.objects) || typeof slide.notes !== "string" || !["title", "title-content", "two-column", "blank"].includes(slide.layout)) throw new Error("Presentation contains an invalid slide.");
    slideIds.add(slide.id);
    const board = createBlackboardDocument();
    const ordinary = slide.objects.filter(object => object.type !== "slide-instrument");
    parseBlackboard({ ...board, id: slide.id, title: slide.title, objects: ordinary, assets: doc.assets, settings: board.settings });
    for (const object of slide.objects) if (object.type === "slide-instrument" && (!doc.assets.some(asset => asset.id === object.assetId) || !["periodic-table", "blackboard"].includes(object.sourceTool))) throw new Error("Presentation contains an invalid scientific instrument.");
    for (const object of slide.objects) if (typeof object.instanceId !== "string" || typeof object.lineageId !== "string") throw new Error("Presentation objects need stable instance and lineage identifiers.");
  }
  return structuredClone(doc as SlideshowDocument);
}

export const serializeSlideshow = (document: SlideshowDocument) => JSON.stringify(parseSlideshow(document), null, 2);
export function slideBounds(slide: SlideshowSlide, object: SlideshowObject): SlideshowBounds {
  const width = Math.abs(object.width), height = Math.abs(object.height);
  if (!object.rotation) return { x: object.x, y: object.y, width, height };
  const radians = object.rotation * Math.PI / 180, cx = object.x + width / 2, cy = object.y + height / 2;
  const corners = [[object.x, object.y], [object.x + width, object.y], [object.x + width, object.y + height], [object.x, object.y + height]].map(([x, y]) => ({ x: cx + (x! - cx) * Math.cos(radians) - (y! - cy) * Math.sin(radians), y: cy + (x! - cx) * Math.sin(radians) + (y! - cy) * Math.cos(radians) }));
  const x = Math.min(...corners.map(point => point.x)), y = Math.min(...corners.map(point => point.y)), right = Math.max(...corners.map(point => point.x)), bottom = Math.max(...corners.map(point => point.y));
  void slide;
  return { x, y, width: right - x, height: bottom - y };
}
export function duplicateSlide(slide: SlideshowSlide): SlideshowSlide {
  return { ...structuredClone(slide), id: uid("slide"), title: `${slide.title} copy`, objects: slide.objects.map(object => ({ ...structuredClone(object), id: uid(object.type), instanceId: uid("instance") })) };
}
