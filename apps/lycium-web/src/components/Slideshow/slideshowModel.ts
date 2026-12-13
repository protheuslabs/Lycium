import { createBlackboardDocument, createObject, parseBlackboard, resizeObject, type BlackboardAsset, type BlackboardObject, type BlackboardStyle, type TextStyleRun } from "../Blackboard/blackboardModel";
import { validateLectureScene } from "./lectureScene";
import { isValidVideoReference } from "../Video/videoSource";
import type { VideoReference } from "../Video/videoSource";
import { parseReactionDocument } from "../Reaction/reactionModel";
import type { ParticleCommand } from "../Particle/particleCommands";
import { parseParticleCommand } from "../Particle/particleCommands";
import { parseParticleDocument } from "../Particle/particleModel";

export type SlideLayout = "title" | "title-content" | "two-column" | "blank";
export type SlideInstrumentObject = { id: string; type: "slide-instrument"; x: number; y: number; width: number; height: number; rotation: number; layer: number; locked: boolean; groupId?: string; style: BlackboardStyle; assetId: string; sourceTool: "periodic-table" | "blackboard"; sourceDocument: unknown; renderOptions: Record<string, unknown>; instanceId: string; lineageId: string };
export type SlideApplicationObject = { id: string; type: "slide-application"; applicationId: "periodic-table" | "atom-studio" | "molecule-studio" | "reaction-studio" | "blackboard" | "particle-studio" | "code-studio-demo"; config: Record<string, unknown>; interactionMode: "interactive" | "readonly"; permissions: { allowInteraction: boolean; allowAssistance: boolean }; x: number; y: number; width: number; height: number; rotation: number; layer: number; locked: boolean; groupId?: string; style: BlackboardStyle; instanceId: string; lineageId: string };
export type SlideVideoObject = { id:string; type:"slide-video"; videoReference:VideoReference & { title: string }; x:number;y:number;width:number;height:number;rotation:number;layer:number;locked:boolean;groupId?:string;style:BlackboardStyle;instanceId:string;lineageId:string };
export type SlideshowObject = (BlackboardObject | SlideInstrumentObject | SlideApplicationObject | SlideVideoObject) & { instanceId: string; lineageId: string };
export type LectureSentence = { id: string; text: string; spokenText?: string; captionText?: string };
export type LectureSceneCue = { sentenceId: string; targetLineageId: string; state?: Record<string, unknown>; operation?: { type: "play-reaction" } | { type: "particle"; command: ParticleCommand } | { type: "code-demo-step"; stageIndex: number } };
export type SlideshowSlide = { id: string; title: string; layout: SlideLayout; background: string; notes: string; lecture?: { sentences: LectureSentence[]; cues: LectureSceneCue[] }; learningObjectives: string[]; transition?: "instant" | "fade"; objects: SlideshowObject[] };
export type SlideshowDocument = { version: 1; id: string; title: string; theme: "scientific-blue" | "midnight" | "paper"; slides: SlideshowSlide[]; assets: BlackboardAsset[]; courseAssociation: { courseId: string; lessonId: string; resourceIds: string[] }; sourceReferences?: unknown[]; authoringMetadata?: Record<string, unknown> };
export type SlideshowBounds = { x: number; y: number; width: number; height: number };
export type SlideshowClipboard = { objects: SlideshowObject[]; assets: BlackboardAsset[] };
export const SLIDE_SIZE = { width: 1280, height: 720 } as const;
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
export const orderSlideshowObjects = (objects: SlideshowObject[]) => objects.slice().sort((a, b) => a.layer - b.layer);

export function reconcileTextRuns(oldText: string, nextText: string, runs?: TextStyleRun[]): TextStyleRun[] | undefined {
  if (oldText === nextText) return runs;
  const slice = (from: number, to: number) => {
    const source = runs?.length ? runs : [{ text: oldText }], result: TextStyleRun[] = []; let offset = 0;
    for (const run of source) { const start = Math.max(0, from - offset), end = Math.min(run.text.length, to - offset); if (end > start) result.push({ ...run, text: run.text.slice(start, end) }); offset += run.text.length; }
    return result;
  };
  let prefix = 0; while (prefix < oldText.length && prefix < nextText.length && oldText[prefix] === nextText[prefix]) prefix++;
  let suffix = 0; while (suffix < oldText.length - prefix && suffix < nextText.length - prefix && oldText[oldText.length - 1 - suffix] === nextText[nextText.length - 1 - suffix]) suffix++;
  const inserted = nextText.slice(prefix, nextText.length - suffix);
  const result = [...slice(0, prefix), ...(inserted ? [{ text: inserted }] : []), ...slice(oldText.length - suffix, oldText.length)];
  return result.length ? result : undefined;
}

export function addBulletsToText(text: string, runs?: TextStyleRun[]): { text: string; runs?: TextStyleRun[] } {
  const slice = (from: number, to: number) => {
    const source = runs?.length ? runs : [{ text }], result: TextStyleRun[] = []; let offset = 0;
    for (const run of source) { const start = Math.max(0, from - offset), end = Math.min(run.text.length, to - offset); if (end > start) result.push({ ...run, text: run.text.slice(start, end) }); offset += run.text.length; }
    return result;
  };
  const result: TextStyleRun[] = []; let offset = 0;
  for (const line of text.split("\n")) {
    if (line.startsWith("• ")) result.push(...slice(offset, offset + line.length));
    else { result.push({ text: "• " }, ...slice(offset, offset + line.length)); }
    offset += line.length;
    if (offset < text.length) { result.push(...slice(offset, offset + 1)); offset++; }
  }
  const nextText = text.split("\n").map(line => line.startsWith("• ") ? line : `• ${line}`).join("\n");
  return { text: nextText, runs: result.length ? result : undefined };
}

export function captureSlideshowClipboard(objects: SlideshowObject[], assets: BlackboardAsset[]): SlideshowClipboard {
  const copied = structuredClone(objects), used = new Set(copied.flatMap(object => "assetId" in object ? [object.assetId] : []));
  return { objects: copied, assets: structuredClone(assets.filter(asset => used.has(asset.id))) };
}

export function pasteSlideshowClipboard(packet: SlideshowClipboard, offset = 24): SlideshowClipboard {
  const assetIds = new Map(packet.assets.map(asset => [asset.id, uid("asset")])), groupIds = new Map<string, string>();
  const objects = packet.objects.map(object => ({ ...structuredClone(object), id: uid(object.type), instanceId: uid("instance"), x: object.x + offset, y: object.y + offset,
    ...(object.groupId ? { groupId: groupIds.get(object.groupId) ?? (groupIds.set(object.groupId, uid("group")), groupIds.get(object.groupId)) } : {}),
    ...( "assetId" in object ? { assetId: assetIds.get(object.assetId) ?? object.assetId } : {})
  } as SlideshowObject));
  return { objects, assets: packet.assets.map(asset => ({ ...structuredClone(asset), id: assetIds.get(asset.id)! })) };
}

export function resizeSlideshowObjectFromHandle(object: SlideshowObject, width: number, height: number, handle: string): SlideshowObject {
  const nextWidth = Math.max(24, width), nextHeight = Math.max(24, height), oldCenter = { x: object.width / 2, y: object.height / 2 }, newCenter = { x: nextWidth / 2, y: nextHeight / 2 };
  const anchor = (w: number, h: number) => ({ x: handle.includes("w") ? w : handle.includes("e") ? 0 : w / 2, y: handle.includes("n") ? h : handle.includes("s") ? 0 : h / 2 });
  const oldAnchor = anchor(object.width, object.height), newAnchor = anchor(nextWidth, nextHeight), radians = object.rotation * Math.PI / 180;
  const dx = (oldAnchor.x - oldCenter.x) - (newAnchor.x - newCenter.x), dy = (oldAnchor.y - oldCenter.y) - (newAnchor.y - newCenter.y);
  const x = object.x + oldCenter.x - newCenter.x + dx * Math.cos(radians) - dy * Math.sin(radians);
  const y = object.y + oldCenter.y - newCenter.y + dx * Math.sin(radians) + dy * Math.cos(radians);
  return object.type === "slide-instrument" || object.type === "slide-application" ? { ...object, x, y, width: nextWidth, height: nextHeight } : resizeObject({ ...object, x, y } as BlackboardObject, nextWidth, nextHeight) as SlideshowObject;
}

export function preserveLockedSlideshowObjects(previous: SlideshowSlide, next: SlideshowSlide, unlockIds: string[] = []): SlideshowSlide {
  const allowed = new Set(unlockIds), previousById = new Map(previous.objects.map(object => [object.id, object]));
  const incomingIds = new Set(next.objects.map(object => object.id));
  const objects = next.objects.map(object => {
    const old = previousById.get(object.id);
    return old?.locked && !allowed.has(old.id) ? old : object;
  });
  for (const [index, old] of previous.objects.entries()) {
    if (!old.locked || allowed.has(old.id) || incomingIds.has(old.id)) continue;
    const laterId = previous.objects.slice(index + 1).find(item => incomingIds.has(item.id))?.id;
    const laterIndex = laterId ? objects.findIndex(item => item.id === laterId) : -1;
    const earlierId = previous.objects.slice(0, index).reverse().find(item => incomingIds.has(item.id))?.id;
    const earlierIndex = earlierId ? objects.findIndex(item => item.id === earlierId) : -1;
    const insertAt = laterIndex >= 0 ? laterIndex : earlierIndex >= 0 ? earlierIndex + 1 : objects.length;
    objects.splice(insertAt, 0, old);
  }
  return { ...next, objects };
}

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
  return { id: uid("slide"), title, layout, background: "#ffffff", notes: "", learningObjectives: [], transition: "instant", objects };
}

export function stabilizeSlidePreview(slide: SlideshowSlide, previewKey: string): SlideshowSlide {
  const prefix = `preview-${previewKey}`;
  const groups = new Map<string, string>();
  return {
    ...slide,
    id: `${prefix}-slide`,
    objects: slide.objects.map((object, index) => {
      const groupId = object.groupId ? groups.get(object.groupId) ?? `${prefix}-group-${groups.size}` : undefined;
      if (object.groupId && groupId) groups.set(object.groupId, groupId);
      return {
        ...object,
        id: `${prefix}-object-${index}`,
        instanceId: `${prefix}-instance-${index}`,
        lineageId: `${prefix}-lineage-${index}`,
        ...(groupId ? { groupId } : {}),
      } as SlideshowObject;
    }),
  };
}

export function applySlideLayout(slide: SlideshowSlide, layout: SlideLayout): SlideshowSlide {
  const template = createSlide(layout, slide.title), slots = template.objects.filter((object): object is Extract<SlideshowObject, { type: "text" }> => object.type === "text");
  let slotIndex = 0;
  const objects = slide.objects.map(object => {
    if (object.type !== "text") return object;
    const slot = slots[slotIndex++];
    return slot ? { ...object, x: slot.x, y: slot.y, width: slot.width, height: slot.height, style: { ...object.style, fontSize: slot.style.fontSize, fontWeight: slot.style.fontWeight } } : object;
  });
  if (!objects.some(object => object.type === "text") && slots.length) objects.push(...slots.map(object => ({ ...object, instanceId: uid("instance"), lineageId: uid("lineage") })));
  return { ...slide, layout, objects };
}

export function createSlideshowDocument(title = "Untitled presentation"): SlideshowDocument {
  const slide = createSlide("title", title);
  return { version: 1, id: uid("presentation"), title, theme: "scientific-blue", slides: [slide], assets: [], courseAssociation: { courseId: "", lessonId: "", resourceIds: [] } };
}

export function parseSlideshow(value: unknown): SlideshowDocument {
  if (!value || typeof value !== "object") throw new Error("Invalid Slideshow document.");
  const doc = value as Partial<SlideshowDocument>;
  if (doc.version !== 1 || typeof doc.id !== "string" || typeof doc.title !== "string" || !["scientific-blue", "midnight", "paper"].includes(doc.theme as string) || !Array.isArray(doc.slides) || !Array.isArray(doc.assets)) throw new Error("Unsupported Slideshow document.");
  const association = doc.courseAssociation ?? { courseId: "", lessonId: "", resourceIds: [] };
  if (doc.title.length > 200 || doc.slides.length > 500 || doc.assets.length > 250 || typeof association.courseId !== "string" || typeof association.lessonId !== "string" || !Array.isArray(association.resourceIds) || association.resourceIds.length > 500) throw new Error("Presentation exceeds supported limits or has invalid course links.");
  if (doc.sourceReferences !== undefined && (!Array.isArray(doc.sourceReferences) || doc.sourceReferences.length > 100)) throw new Error("Presentation source references are invalid.");
  if (doc.authoringMetadata !== undefined && (!doc.authoringMetadata || typeof doc.authoringMetadata !== "object" || Array.isArray(doc.authoringMetadata))) throw new Error("Presentation authoring metadata is invalid.");
  const slideIds = new Set<string>();
  const objectIds = new Set<string>(), instanceIds = new Set<string>();
  for (const slide of doc.slides) {
    if (!slide || typeof slide.id !== "string" || slideIds.has(slide.id) || typeof slide.title !== "string" || slide.title.length > 300 || typeof slide.background !== "string" || !/^(#[\da-f]{3,8}|transparent|none|[a-z]{1,20}|rgba?\([\d.,%\s]+\))$/i.test(slide.background) || typeof slide.notes !== "string" || slide.notes.length > 100_000 || !Array.isArray(slide.learningObjectives) || slide.learningObjectives.length > 100 || slide.learningObjectives.some(value => typeof value !== "string" || value.length > 500) || (slide.transition !== undefined && !["instant", "fade"].includes(slide.transition)) || !Array.isArray(slide.objects) || slide.objects.length > 2000 || !["title", "title-content", "two-column", "blank"].includes(slide.layout)) throw new Error("Presentation contains an invalid slide.");
    slideIds.add(slide.id);
    if (slide.objects.filter(object => object?.type === "slide-video").length > 1) throw new Error("A slide can contain only one playback-driving video.");
    for (const object of slide.objects) {
      if (!object || !["stroke", "line", "arrow", "rectangle", "ellipse", "text", "equation", "image", "instrument", "slide-instrument", "slide-application", "slide-video"].includes(object.type) || typeof object.id !== "string" || objectIds.has(object.id) || typeof object.instanceId !== "string" || instanceIds.has(object.instanceId) || typeof object.lineageId !== "string" || !object.style || typeof object.style.stroke !== "string" || typeof object.style.fill !== "string" || !/^(#[\da-f]{3,8}|transparent|none|[a-z]{1,20}|rgba?\([\d.,%\s]+\))$/i.test(object.style.stroke) || !/^(#[\da-f]{3,8}|transparent|none|[a-z]{1,20}|rgba?\([\d.,%\s]+\))$/i.test(object.style.fill) || !["sans-serif", "serif"].includes(object.style.fontFamily) || !["left", "center", "right"].includes(object.style.textAlign) || !["solid", "dashed"].includes(object.style.dash) || ![400, 600, 700].includes(object.style.fontWeight) || ![object.x, object.y, object.width, object.height, object.rotation, object.layer, object.style.strokeWidth, object.style.fontSize, object.style.opacity].every(Number.isFinite) || Math.abs(object.x) > 100_000 || Math.abs(object.y) > 100_000 || object.width < 0 || object.height < 0 || object.width > 20_000 || object.height > 20_000 || object.style.strokeWidth < 0 || object.style.fontSize < 1 || object.style.fontSize > 512 || object.style.opacity < 0 || object.style.opacity > 1) throw new Error("Presentation contains an invalid object.");
      objectIds.add(object.id); instanceIds.add(object.instanceId);
      if (object.type === "text" && (typeof object.text !== "string" || object.text.length > 100_000 || (object.runs !== undefined && (!Array.isArray(object.runs) || object.runs.length > 10_000 || object.runs.some(run => !run || typeof run.text !== "string" || Object.keys(run).some(key => !["text", "bold", "italic", "underline"].includes(key)) || [run.bold, run.italic, run.underline].some(value => value !== undefined && typeof value !== "boolean")) || object.runs.map(run => run.text).join("") !== object.text)))) throw new Error("Presentation contains invalid rich text.");
      if (object.type === "equation" && (typeof object.latex !== "string" || object.latex.length > 20_000)) throw new Error("Presentation contains an invalid equation.");
      if ((object.type === "stroke" || object.type === "line" || object.type === "arrow") && (!Array.isArray(object.points) || object.points.length < 2 || object.points.length > 20_000 || object.points.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y) || Math.abs(point.x) > 20_000 || Math.abs(point.y) > 20_000))) throw new Error("Presentation contains invalid drawing coordinates.");
      if (object.type === "slide-instrument" && (!doc.assets.some(asset => asset.id === object.assetId) || !["periodic-table", "blackboard"].includes(object.sourceTool))) throw new Error("Presentation contains an invalid scientific instrument.");
      if (object.type === "slide-application" && (!(object.applicationId === "periodic-table" || object.applicationId === "atom-studio" || object.applicationId === "molecule-studio" || object.applicationId === "reaction-studio" || object.applicationId === "blackboard" || object.applicationId === "particle-studio" || object.applicationId === "code-studio-demo") || !object.config || typeof object.config !== "object" || Array.isArray(object.config) || JSON.stringify(object.config).length > 24_000 || !(object.interactionMode === "interactive" || object.interactionMode === "readonly") || typeof object.permissions?.allowInteraction !== "boolean" || typeof object.permissions?.allowAssistance !== "boolean")) throw new Error("Presentation contains an invalid embedded application.");
      if (object.type === "slide-application" && object.applicationId === "code-studio-demo") {
        const config = object.config;
        if (Object.keys(config).some((key) => !["artifactId", "title", "stageCount", "stageIndex"].includes(key)) || typeof config.artifactId !== "string" || !/^[0-9a-f-]{36}$/i.test(config.artifactId) || typeof config.title !== "string" || !config.title.trim() || config.title.length > 200 || !Number.isInteger(config.stageCount) || (config.stageCount as number) < 1 || (config.stageCount as number) > 12 || (config.stageIndex !== undefined && (!Number.isInteger(config.stageIndex) || (config.stageIndex as number) < 0 || (config.stageIndex as number) >= (config.stageCount as number)))) throw new Error("Presentation contains an invalid Code Studio demonstration reference.");
      }
      if (object.type === "slide-application" && object.applicationId === "reaction-studio") { try { if (Object.keys(object.config).length !== 1) throw new Error(); parseReactionDocument(object.config.reactionDocument); } catch { throw new Error("Presentation contains an invalid Reaction Studio document."); } }
      if (object.type === "slide-application" && object.applicationId === "particle-studio") { try { if (Object.keys(object.config).some(key=>!["particleDocument","particleSequence","applicationLayout"].includes(key))) throw new Error(); parseParticleDocument(object.config.particleDocument); if(object.config.particleSequence!==undefined&&(!Array.isArray(object.config.particleSequence)||object.config.particleSequence.length>120))throw new Error(); for(const command of (object.config.particleSequence??[]) as unknown[])parseParticleCommand(command); } catch { throw new Error("Presentation contains an invalid Particle Studio document."); } }
      if (object.type === "slide-video" && (!isValidVideoReference(object.videoReference) || typeof object.videoReference.title !== "string" || !object.videoReference.title.trim())) throw new Error("Presentation contains an invalid video reference.");
      if ((object.type === "image" || object.type === "instrument") && !doc.assets.some(asset => asset.id === object.assetId)) throw new Error("Presentation refers to a missing visual asset.");
    }
    validateLectureScene(slide);
    const board = createBlackboardDocument();
    const ordinary = slide.objects.filter(object => object.type !== "slide-instrument" && object.type !== "slide-application");
    parseBlackboard({ ...board, id: slide.id, title: slide.title, objects: ordinary, assets: doc.assets, settings: board.settings });
  }
  return structuredClone({ ...doc, courseAssociation: association } as SlideshowDocument);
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
