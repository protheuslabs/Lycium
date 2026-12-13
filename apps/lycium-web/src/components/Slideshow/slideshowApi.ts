import { arrange, createObject, detectOverlaps, parseBlackboard, type BlackboardAsset, type BlackboardObject, type CreateObjectSpec } from "../Blackboard/blackboardModel";
import { captureInstrumentDocument, type SnapshotTool } from "../Blackboard/instrumentSnapshots";
import { convertLatexToMathMl } from "mathlive/ssr";
import { isValidVideoReference } from "../Video/videoSource";
import { parseReactionDocument } from "../Reaction/reactionModel";
import { parseParticleDocument } from "../Particle/particleModel";
import { parseParticleCommand } from "../Particle/particleCommands";
import type { VideoReference } from "../Video/videoSource";
import { applySlideLayout, createSlide, duplicateSlide, parseSlideshow, preserveLockedSlideshowObjects, SLIDE_SIZE, type SlideshowDocument, type SlideshowObject, type SlideLayout } from "./slideshowModel";

export type SlideDiagnostic = { code: "outside-slide" | "text-overflow-risk" | "overlap" | "missing-asset" | "invalid-instrument"; severity: "warning" | "error"; message: string; objectIds: string[] };
export type SlideshowCommand =
  | { operation: "setPresentationTitle"; title: string }
  | { operation: "setPresentationTheme"; theme: SlideshowDocument["theme"] }
  | { operation: "createSlide"; layout?: SlideLayout; title?: string; afterSlideId?: string }
  | { operation: "duplicateSlide"; slideId: string }
  | { operation: "moveSlide"; slideId: string; index: number }
  | { operation: "deleteSlide"; slideId: string }
  | { operation: "setLayout"; slideId: string; layout: SlideLayout }
  | { operation: "setSlideTransition"; slideId: string; transition: "instant" | "fade" }
  | { operation: "addObject"; slideId: string; object: BlackboardObject | CreateObjectSpec & { type: BlackboardObject["type"] } }
  | { operation: "updateObject"; slideId: string; objectId: string; patch: Partial<BlackboardObject> }
  | { operation: "unlockObject"; slideId: string; objectId: string }
  | { operation: "deleteObject"; slideId: string; objectId: string }
  | { operation: "insertInstrument"; slideId: string; tool: SnapshotTool; sourceDocument: unknown; x?: number; y?: number }
  | { operation: "insertApplication"; slideId: string; applicationId: "periodic-table" | "atom-studio" | "molecule-studio" | "reaction-studio" | "blackboard" | "particle-studio" | "code-studio-demo"; config: Record<string, unknown>; x?: number; y?: number; width?: number; height?: number; interactionMode?: "interactive" | "readonly"; permissions?: { allowInteraction: boolean; allowAssistance: boolean } }
  | { operation: "insertVideo"; slideId:string; videoReference:VideoReference & { title:string }; x?:number;y?:number;width?:number;height?:number }
  | { operation: "insertSourceVisual"; slideId: string; sourceTool: "blackboard" | "periodic-table"; title: string; sourceDocument: unknown; svg: string; width: number; height: number; x?: number; y?: number }
  | { operation: "alignObjects"; slideId: string; objectIds: string[]; layout: Parameters<typeof arrange>[2] }
  | { operation: "setSpeakerNotes"; slideId: string; notes: string }
  | { operation: "replaceSlide"; slide: SlideshowDocument["slides"][number]; unlockIds?: string[] };

const id = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
function checked(document: SlideshowDocument) { return parseSlideshow(document); }

export function validateSlide(document: SlideshowDocument, slideId: string): SlideDiagnostic[] {
  const slide = document.slides.find(item => item.id === slideId);
  if (!slide) return [{ code: "invalid-instrument", severity: "error", message: `Slide ${slideId} does not exist.`, objectIds: [] }];
  const diagnostics: SlideDiagnostic[] = [], assets = new Set(document.assets.map(asset => asset.id));
  const boardObjects = slide.objects.filter(object => object.type !== "slide-instrument" && object.type !== "slide-application");
  const board = parseBlackboard({ version: 1, id: document.id, title: document.title, objects: boardObjects, assets: document.assets, settings: { background: "plain", snapToGrid: false, shapeRecognition: false, gridSize: 24 } });
  for (const object of slide.objects) {
    const right = object.x + object.width, bottom = object.y + object.height;
    if (object.x < 0 || object.y < 0 || right > SLIDE_SIZE.width || bottom > SLIDE_SIZE.height) diagnostics.push({ code: "outside-slide", severity: "warning", message: `${object.type} extends beyond the slide edge.`, objectIds: [object.id] });
    if (object.type === "text" && object.text.length > Math.max(40, object.width / Math.max(5, object.style.fontSize * .48) * Math.max(1, object.height / (object.style.fontSize * 1.35)))) diagnostics.push({ code: "text-overflow-risk", severity: "warning", message: "Text may overflow its box at the current font size.", objectIds: [object.id] });
    if ((object.type === "image" || object.type === "instrument") && !assets.has(object.assetId)) diagnostics.push({ code: "missing-asset", severity: "error", message: "This object refers to an unavailable asset.", objectIds: [object.id] });
    if (object.type === "instrument" && !object.sourceDocument) diagnostics.push({ code: "invalid-instrument", severity: "error", message: "Scientific illustration is missing its editable source document.", objectIds: [object.id] });
  }
  for (const [a, b] of detectOverlaps(board as never)) diagnostics.push({ code: "overlap", severity: "warning", message: "Objects overlap. Check that this is intentional.", objectIds: [a, b] });
  return diagnostics;
}

export function slideshowSlideSvg(document: SlideshowDocument, slideId: string): string {
  const slide = document.slides.find(item => item.id === slideId);
  if (!slide) throw new Error("Slide was not found.");
  const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const defs = `<defs><marker id="bb-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L8 3L0 6Z" fill="context-stroke"/></marker><marker id="bb-arrow-start" markerWidth="10" markerHeight="10" refX="0" refY="3" orient="auto-start-reverse"><path d="M8 0L0 3L8 6Z" fill="context-stroke"/></marker></defs>`;
  const rendered = slide.objects.slice().sort((a, b) => a.layer - b.layer).map(object => {
    const s = object.style, transform = `translate(${object.x} ${object.y}) rotate(${object.rotation} ${object.width / 2} ${object.height / 2})`, common = `stroke="${escape(s.stroke)}" stroke-width="${s.strokeWidth}" opacity="${s.opacity}"${s.dash === "dashed" ? ' stroke-dasharray="10 7"' : ""}`;
    if (object.type === "stroke") return `<path transform="${transform}" d="${object.points.map((point, i) => `${i ? "L" : "M"}${point.x} ${point.y}`).join(" ")}" fill="none" ${common} stroke-linecap="round" stroke-linejoin="round"/>`;
    if (object.type === "line" || object.type === "arrow") return `<line transform="${transform}" x1="${object.points[0].x}" y1="${object.points[0].y}" x2="${object.points[1].x}" y2="${object.points[1].y}" fill="none" ${common}${object.type === "arrow" ? ' marker-end="url(#bb-arrow)"' : ""}${object.doubleHeaded ? ' marker-start="url(#bb-arrow-start)"' : ""}/>`;
    if (object.type === "rectangle") return `<rect transform="${transform}" width="${object.width}" height="${object.height}" rx="${object.rounded ? 16 : 0}" fill="${escape(s.fill)}" ${common}/>`;
    if (object.type === "ellipse") return `<ellipse transform="${transform}" cx="${object.width / 2}" cy="${object.height / 2}" rx="${object.width / 2}" ry="${object.height / 2}" fill="${escape(s.fill)}" ${common}/>`;
    if (object.type === "text") return `<foreignObject transform="${transform}" width="${object.width}" height="${object.height}" opacity="${s.opacity}"><div xmlns="http://www.w3.org/1999/xhtml" style="box-sizing:border-box;width:100%;height:100%;padding:2px 4px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.25;color:${escape(s.stroke)};font-family:${s.fontFamily === "serif" ? "Georgia,serif" : "Arial,sans-serif"};font-size:${s.fontSize}px;font-weight:${s.fontWeight};text-align:${s.textAlign}">${object.runs?.length ? object.runs.map(run => `<span${run.bold !== undefined ? ` style="font-weight:${run.bold ? 700 : 400};${run.italic ? "font-style:italic;" : ""}${run.underline ? "text-decoration:underline;" : ""}"` : run.italic || run.underline ? ` style="${run.italic ? "font-style:italic;" : ""}${run.underline ? "text-decoration:underline;" : ""}"` : ""}>${escape(run.text)}</span>`).join("") : escape(object.text)}</div></foreignObject>`;
    if (object.type === "equation") return `<foreignObject transform="${transform}" width="${object.width}" height="${object.height}" opacity="${s.opacity}"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;width:100%;height:100%;align-items:center;color:${escape(s.stroke)};font-size:${s.fontSize}px"><math xmlns="http://www.w3.org/1998/Math/MathML">${convertLatexToMathMl(object.latex)}</math></div></foreignObject>`;
    const asset = "assetId" in object ? document.assets.find(item => item.id === object.assetId) : undefined;
    return asset ? `<image transform="${transform}" href="${escape(asset.dataUrl)}" width="${object.width}" height="${object.height}" preserveAspectRatio="xMidYMid meet"/>` : "";
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xhtml="http://www.w3.org/1999/xhtml" width="${SLIDE_SIZE.width}" height="${SLIDE_SIZE.height}" viewBox="0 0 ${SLIDE_SIZE.width} ${SLIDE_SIZE.height}">${defs}<rect width="100%" height="100%" fill="${escape(slide.background)}"/>${rendered}</svg>`;
}

export class SlideshowApi {
  private document: SlideshowDocument;
  private readonly onChange?: (document: SlideshowDocument) => void;
  constructor(document: SlideshowDocument, onChange?: (document: SlideshowDocument) => void) { this.document = checked(document); this.onChange = onChange; }
  getDocument() { return structuredClone(this.document); }
  validateSlide(slideId: string) { return validateSlide(this.document, slideId); }
  renderPreview(slideId: string) { return slideshowSlideSvg(this.document, slideId); }
  execute(command: SlideshowCommand): { ok: true; document: SlideshowDocument; ids: string[] } | { ok: false; document: SlideshowDocument; error: string } {
    try { validateCommand(command); const next = this.apply(this.document, command); this.document = checked(next.document); this.onChange?.(this.getDocument()); return { ok: true, document: this.getDocument(), ids: next.ids }; }
    catch (error) { return { ok: false, document: this.getDocument(), error: error instanceof Error ? error.message : "Slideshow command failed." }; }
  }
  executeBatch(commands: SlideshowCommand[]) {
    let next = this.getDocument(); const ids: string[] = [];
    try { if (!Array.isArray(commands) || commands.length > 100 || JSON.stringify(commands).length > 2_000_000) throw new Error("A command batch can contain up to 100 operations and 2 MB of JSON."); for (const command of commands) { validateCommand(command); const result = this.apply(next, command); next = checked(result.document); ids.push(...result.ids); } this.document = next; this.onChange?.(this.getDocument()); return { ok: true as const, document: this.getDocument(), ids }; }
    catch (error) { return { ok: false as const, document: this.getDocument(), error: error instanceof Error ? error.message : "Batch was rejected; no changes were applied." }; }
  }
  private apply(document: SlideshowDocument, command: SlideshowCommand): { document: SlideshowDocument; ids: string[] } {
    const slideIndex = (slideId: string) => { const index = document.slides.findIndex(slide => slide.id === slideId); if (index < 0) throw new Error(`Slide ${slideId} was not found.`); return index; };
    if (command.operation === "replaceSlide") {
      const index = slideIndex(command.slide.id), slides = [...document.slides];
      slides[index] = preserveLockedSlideshowObjects(slides[index]!, command.slide, command.unlockIds ?? []);
      return { document: { ...document, slides }, ids: [command.slide.id] };
    }
    if (command.operation === "setPresentationTitle") return { document: { ...document, title: command.title }, ids: [document.id] };
    if (command.operation === "setPresentationTheme") return { document: { ...document, theme: command.theme }, ids: [document.id] };
    if (command.operation === "createSlide") { const slide = createSlide(command.layout ?? "blank", command.title ?? `Slide ${document.slides.length + 1}`), slides = [...document.slides]; const at = command.afterSlideId ? slideIndex(command.afterSlideId) + 1 : slides.length; slides.splice(at, 0, slide); return { document: { ...document, slides }, ids: [slide.id] }; }
    if (command.operation === "duplicateSlide") { const slide = duplicateSlide(document.slides[slideIndex(command.slideId)]!); const slides = [...document.slides]; slides.splice(slideIndex(command.slideId) + 1, 0, slide); return { document: { ...document, slides }, ids: [slide.id] }; }
    if (command.operation === "moveSlide") { const slides = [...document.slides], [slide] = slides.splice(slideIndex(command.slideId), 1); if (!Number.isInteger(command.index) || command.index < 0 || command.index > slides.length) throw new Error("Slide position is outside the presentation."); slides.splice(command.index, 0, slide!); return { document: { ...document, slides }, ids: [slide!.id] }; }
    if (command.operation === "deleteSlide") { if (document.slides.length <= 1) throw new Error("A presentation must contain at least one slide."); const slides = document.slides.filter(slide => slide.id !== command.slideId); if (slides.length === document.slides.length) throw new Error(`Slide ${command.slideId} was not found.`); return { document: { ...document, slides }, ids: [] }; }
    const index = slideIndex(command.slideId), slides = [...document.slides], slide = slides[index]!;
    if (command.operation === "setLayout") { slides[index] = preserveLockedSlideshowObjects(slide, applySlideLayout(slide, command.layout)); return { document: { ...document, slides }, ids: [slide.id] }; }
    if (command.operation === "setSlideTransition") { slides[index] = { ...slide, transition: command.transition }; return { document: { ...document, slides }, ids: [slide.id] }; }
    if (command.operation === "setSpeakerNotes") { slides[index] = { ...slide, notes: command.notes }; return { document: { ...document, slides }, ids: [slide.id] }; }
    if (command.operation === "insertApplication") {
      const object: SlideshowObject = { id: id("application"), type: "slide-application", applicationId: command.applicationId, config: structuredClone(command.config), interactionMode: command.interactionMode ?? "interactive", permissions: command.permissions ?? { allowInteraction: true, allowAssistance: true }, x: command.x ?? 70, y: command.y ?? 7, width: command.width ?? 1140, height: command.height ?? 706, rotation: 0, layer: Math.max(0, ...slide.objects.map(item => item.layer + 1)), locked: false, style: { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid", fontSize: 24, fontWeight: 400, fontFamily: "sans-serif", textAlign: "left" }, instanceId: id("instance"), lineageId: id("lineage") };
      slides[index] = { ...slide, objects: [...slide.objects, object] };
      return { document: { ...document, slides }, ids: [object.id] };
    }
    if(command.operation==="insertVideo") { if (slide.objects.some(object => object.type === "slide-video")) throw new Error("A slide can contain only one playback-driving video."); const object:SlideshowObject={id:id("video"),type:"slide-video",videoReference:structuredClone(command.videoReference),x:command.x??80,y:command.y??40,width:command.width??1120,height:command.height??630,rotation:0,layer:Math.max(0,...slide.objects.map(item=>item.layer+1)),locked:false,style:{stroke:"transparent",fill:"transparent",strokeWidth:0,opacity:1,dash:"solid",fontSize:24,fontWeight:400,fontFamily:"sans-serif",textAlign:"left"},instanceId:id("instance"),lineageId:id("lineage")};slides[index]={...slide,objects:[...slide.objects,object]};return {document:{...document,slides},ids:[object.id]}; }
    if (command.operation === "insertInstrument") {
      const capture = captureInstrumentDocument(command.tool, command.sourceDocument as never), assetId = id("asset"), asset: BlackboardAsset = { id: assetId, mimeType: "image/svg+xml", dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(capture.svg)}`, width: capture.width, height: capture.height }, object = createObject("instrument", { x: command.x ?? 670, y: command.y ?? 190, width: 500, height: 288, assetId, toolType: command.tool, documentVersion: 1, sourceDocument: capture.sourceDocument, renderOptions: capture.renderOptions }) as SlideshowObject;
      object.instanceId = id("instance"); object.lineageId = id("lineage"); slides[index] = { ...slide, objects: [...slide.objects, object] }; return { document: { ...document, slides, assets: [...document.assets, asset] }, ids: [object.id] };
    }
    if (command.operation === "insertSourceVisual") {
      const assetId = id("asset"), width = command.width, height = command.height;
      const asset: BlackboardAsset = { id: assetId, mimeType: "image/svg+xml", dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(command.svg)}`, width, height };
      const object = { id: id("source"), type: "slide-instrument" as const, x: command.x ?? 120, y: command.y ?? 120, width: Math.min(width, 900), height: Math.min(height, 560), rotation: 0, layer: Math.max(0, ...slide.objects.map(item => item.layer + 1)), locked: false, style: { stroke: "transparent", fill: "transparent", strokeWidth: 0, opacity: 1, dash: "solid" as const, fontSize: 24, fontWeight: 400 as const, fontFamily: "sans-serif" as const, textAlign: "left" as const }, assetId, sourceTool: command.sourceTool, sourceDocument: structuredClone(command.sourceDocument), renderOptions: { renderer: "source-instrument-v1", title: command.title }, instanceId: id("instance"), lineageId: id("lineage") } as SlideshowObject;
      slides[index] = { ...slide, objects: [...slide.objects, object] };
      return { document: { ...document, slides, assets: [...document.assets, asset] }, ids: [object.id] };
    }
    if (command.operation === "addObject") { const raw = "type" in command.object && "style" in command.object && "id" in command.object ? command.object as BlackboardObject : createObject(command.object.type, command.object as CreateObjectSpec); const object = { ...structuredClone(raw), instanceId: "instanceId" in raw ? raw.instanceId : id("instance"), lineageId: "lineageId" in raw ? raw.lineageId : id("lineage") } as SlideshowObject; slides[index] = { ...slide, objects: [...slide.objects, object] }; return { document: { ...document, slides }, ids: [object.id] }; }
    if (command.operation === "updateObject") { if (["id", "type", "instanceId", "lineageId"].some(key => key in command.patch)) throw new Error("Object identity and type cannot be changed by an update command."); let found = false; slides[index] = { ...slide, objects: slide.objects.map(object => { if (object.id !== command.objectId) return object; found = true; if (object.locked) throw new Error("Locked objects cannot be edited. Unlock the object first."); return { ...object, ...command.patch, style: command.patch.style ? { ...object.style, ...command.patch.style } : object.style } as SlideshowObject; }) }; if (!found) throw new Error(`Object ${command.objectId} was not found.`); return { document: { ...document, slides }, ids: [command.objectId] }; }
    if (command.operation === "unlockObject") { let found = false; slides[index] = { ...slide, objects: slide.objects.map(object => { if (object.id !== command.objectId) return object; found = true; return { ...object, locked: false } as SlideshowObject; }) }; if (!found) throw new Error(`Object ${command.objectId} was not found.`); return { document: { ...document, slides }, ids: [command.objectId] }; }
    if (command.operation === "deleteObject") { const target = slide.objects.find(object => object.id === command.objectId); if (!target) throw new Error(`Object ${command.objectId} was not found.`); if (target.locked) throw new Error("Locked objects cannot be deleted. Unlock the object first."); slides[index] = { ...slide, objects: slide.objects.filter(object => object.id !== command.objectId) }; return { document: { ...document, slides }, ids: [] }; }
    const objectIds = command.objectIds.filter(objectId => !slide.objects.find(object => object.id === objectId)?.locked), boardObjects = slide.objects.filter(object => object.type !== "slide-instrument" && object.type !== "slide-application");
    const board = parseBlackboard({ version: 1, id: document.id, title: document.title, objects: boardObjects, assets: document.assets, settings: { background: "plain", snapToGrid: false, shapeRecognition: false, gridSize: 24 } }), arranged = arrange(board, objectIds, command.layout), arrangedById = new Map(arranged.objects.map(object => [object.id, object])); slides[index] = { ...slide, objects: slide.objects.map(object => arrangedById.get(object.id) as SlideshowObject ?? object) }; return { document: { ...document, slides }, ids: objectIds };
  }
}

function validateCommand(value: unknown): asserts value is SlideshowCommand {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Command must be a JSON object.");
  const command = value as Record<string, unknown>, operations = ["setPresentationTitle", "setPresentationTheme", "createSlide", "duplicateSlide", "moveSlide", "deleteSlide", "setLayout", "setSlideTransition", "addObject", "updateObject", "unlockObject", "deleteObject", "insertInstrument", "insertApplication", "insertVideo", "insertSourceVisual", "alignObjects", "setSpeakerNotes", "replaceSlide"];
  if(command.operation==="insertVideo"&&!isValidVideoReference(command.videoReference)) throw new Error("Video reference must use a supported HTTPS source and valid clip bounds.");
  if (typeof command.operation !== "string" || !operations.includes(command.operation)) throw new Error("Command has an unsupported operation.");
  if (command.operation === "setPresentationTitle" && (typeof command.title !== "string" || command.title.length > 200)) throw new Error("Presentation title must be 200 characters or fewer.");
  if (command.operation === "setPresentationTheme" && !["scientific-blue", "midnight", "paper"].includes(String(command.theme))) throw new Error("Presentation theme is unsupported.");
  if (command.operation === "setSlideTransition" && !["instant", "fade"].includes(String(command.transition))) throw new Error("Slide transition must be instant or fade.");
  if (command.operation === "insertApplication" && (
    !(command.applicationId === "periodic-table" || command.applicationId === "atom-studio" || command.applicationId === "molecule-studio" || command.applicationId === "reaction-studio" || command.applicationId === "blackboard" || command.applicationId === "particle-studio" || command.applicationId === "code-studio-demo")
    || !command.config || typeof command.config !== "object" || Array.isArray(command.config)
    || ![command.x ?? 70, command.y ?? 7, command.width ?? 1140, command.height ?? 706].every(value => typeof value === "number" && Number.isFinite(value))
    || (command.permissions !== undefined && (!command.permissions || typeof command.permissions !== "object" || Array.isArray(command.permissions) || typeof (command.permissions as Record<string, unknown>).allowInteraction !== "boolean" || typeof (command.permissions as Record<string, unknown>).allowAssistance !== "boolean"))
    || (command.interactionMode !== undefined && !["interactive", "readonly"].includes(String(command.interactionMode)))
  )) throw new Error("Embedded application configuration is invalid.");
  if (command.operation === "insertApplication" && command.applicationId === "code-studio-demo") {
    const config = command.config as Record<string, unknown>;
    if (Object.keys(config).some((key) => !["artifactId", "title", "stageCount", "stageIndex"].includes(key)) || typeof config.artifactId !== "string" || !/^[0-9a-f-]{36}$/i.test(config.artifactId) || typeof config.title !== "string" || !config.title.trim() || config.title.length > 200 || !Number.isInteger(config.stageCount) || (config.stageCount as number) < 1 || (config.stageCount as number) > 12) throw new Error("Code Studio demonstration reference is invalid.");
  }
  if (command.operation === "insertApplication" && command.applicationId === "reaction-studio") {
    const reactionConfig = command.config as Record<string, unknown>;
    try { if (Object.keys(reactionConfig).length !== 1 || !Object.hasOwn(reactionConfig, "reactionDocument")) throw new Error(); parseReactionDocument(reactionConfig.reactionDocument); }
    catch { throw new Error("Reaction Studio requires a valid Reaction Document V1."); }
  }
  if (command.operation === "insertApplication" && command.applicationId === "particle-studio") {
    const particleConfig=command.config as Record<string,unknown>;
    try { if(Object.keys(particleConfig).some(key=>!["particleDocument","particleSequence","applicationLayout"].includes(key)))throw new Error();parseParticleDocument(particleConfig.particleDocument);if(particleConfig.particleSequence!==undefined&&(!Array.isArray(particleConfig.particleSequence)||particleConfig.particleSequence.length>120))throw new Error();for(const operation of (particleConfig.particleSequence??[]) as unknown[])parseParticleCommand(operation); }
    catch { throw new Error("Particle Studio requires a valid Particle Document V1 and supported sequence."); }
  }
  const serializedLength = JSON.stringify(command).length, limit = command.operation === "insertSourceVisual" ? 10_500_000 : command.operation === "replaceSlide" || command.operation === "insertApplication" ? 2_000_000 : 500_000;
  if (serializedLength > limit) throw new Error(`A command exceeds the ${Math.round(limit / 1_000_000 * 10) / 10} MB input limit.`);
  if (command.operation === "insertSourceVisual" && (typeof command.svg !== "string" || command.svg.length > 10_000_000 || !command.svg.trimStart().startsWith("<svg") || /<script\b|<foreignObject\b|\son\w+\s*=|(?:href|src)\s*=\s*["']https?:/i.test(command.svg) || typeof command.title !== "string" || command.title.length > 300 || ![command.width, command.height].every(value => typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 20_000) || !["blackboard", "periodic-table"].includes(String(command.sourceTool)))) throw new Error("Source visual is invalid or exceeds supported limits.");
  for (const key of ["slideId", "objectId"] as const) if (key in command && (typeof command[key] !== "string" || command[key].length > 200)) throw new Error(`Command ${key} must be a short string.`);
}
