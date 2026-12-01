import { strFromU8, unzipSync } from "fflate";
import { createObject, type BlackboardAsset, type BlackboardObject, type BlackboardStyle } from "../Blackboard/blackboardModel";
import { createSlide, createSlideshowDocument, parseSlideshow, SLIDE_SIZE, type SlideshowDocument, type SlideshowObject } from "./slideshowModel";

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 250 * 1024 * 1024;
const MAX_PDF_PAGES = 100;
const MAX_PPTX_SLIDES = 500;
const uid = () => crypto.randomUUID();
const NS = { r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships" };

export type PresentationImport = { document: SlideshowDocument; format: "json" | "pptx" | "pdf"; warnings: string[] };

function parseXml(source: string, label: string): XMLDocument {
  const xml = new DOMParser().parseFromString(source, "application/xml");
  if (xml.getElementsByTagName("parsererror").length) throw new Error(`${label} contains malformed XML.`);
  return xml;
}
const local = (node: ParentNode, name: string) => Array.from(node.childNodes).filter((child): child is Element => child.nodeType === 1 && (child as Element).localName === name);
const descendants = (node: ParentNode, name: string) => Array.from((node as Document | Element).getElementsByTagNameNS("*", name));
const first = (node: ParentNode | null | undefined, name: string) => node ? descendants(node, name)[0] ?? null : null;
const attr = (element: Element | null, name: string, fallback = "") => element?.getAttribute(name) ?? fallback;
const relationshipId = (element: Element | null) => element?.getAttributeNS(NS.r, "id") ?? element?.getAttributeNS(NS.r, "embed") ?? element?.getAttribute("r:id") ?? element?.getAttribute("r:embed") ?? "";
function normalizePackagePath(path: string) { const stack: string[] = []; for (const segment of path.split("/")) { if (!segment || segment === ".") continue; if (segment === "..") stack.pop(); else stack.push(segment); } return stack.join("/"); }
function resolveRelationshipPath(sourcePath: string, target: string) { return normalizePackagePath(target.startsWith("/") ? target.slice(1) : `${sourcePath.slice(0, sourcePath.lastIndexOf("/"))}/${target}`); }
function relationshipMap(entries: Record<string, Uint8Array>, path: string) {
  const relPath = `${path.slice(0, path.lastIndexOf("/") + 1)}_rels/${path.slice(path.lastIndexOf("/") + 1)}.rels`, bytes = entries[relPath];
  if (!bytes) return new Map<string, { target: string; type: string }>();
  const xml = parseXml(strFromU8(bytes), relPath), result = new Map<string, { target: string; type: string }>();
  for (const relation of descendants(xml, "Relationship")) result.set(attr(relation, "Id"), { target: resolveRelationshipPath(path, attr(relation, "Target")), type: attr(relation, "Type") });
  return result;
}
function directColor(node: ParentNode | null, fallback: string) {
  if (!node) return fallback;
  const rgb = first(node, "srgbClr");
  if (rgb) return `#${attr(rgb, "val", "18345a")}`;
  const named = first(node, "sysClr");
  return named ? `#${attr(named, "lastClr", "18345a")}` : fallback;
}
function boxFor(node: Element, scaleX: number, scaleY: number, offsetX: number, offsetY: number) {
  const transform = first(node, "xfrm"), off = transform && first(transform, "off"), ext = transform && first(transform, "ext");
  if (!off || !ext) return null;
  const x = Number(attr(off, "x")), y = Number(attr(off, "y")), cx = Number(attr(ext, "cx")), cy = Number(attr(ext, "cy"));
  if (![x, y, cx, cy].every(Number.isFinite) || cx < 0 || cy < 0 || (cx === 0 && cy === 0)) return null;
  return { x: x * scaleX + offsetX, y: y * scaleY + offsetY, width: cx * scaleX, height: cy * scaleY, rotation: (Number(attr(transform, "rot")) || 0) / 60000 };
}
function placeholderKey(shape: Element) {
  const placeholder = first(shape, "ph");
  if (!placeholder) return [];
  const idx = attr(placeholder, "idx"), type = attr(placeholder, "type");
  return [...(idx ? [`idx:${idx}`] : []), ...(type ? [`type:${type}`] : [])];
}
function paragraphRuns(body: Element) {
  const paragraphs = descendants(body, "p"), runs: Array<{ text: string; bold?: boolean; italic?: boolean; underline?: boolean }> = [];
  for (const paragraph of paragraphs) {
    const pieces: typeof runs = [];
    for (const child of Array.from(paragraph.children)) {
      if (child.localName === "r" || child.localName === "fld") {
        const text = first(child, "t")?.textContent ?? "", props = first(child, "rPr");
        if (text) pieces.push({ text, ...(attr(props, "b") === "1" ? { bold: true } : {}), ...(attr(props, "i") === "1" ? { italic: true } : {}), ...(attr(props, "u") && attr(props, "u") !== "none" ? { underline: true } : {}) });
      } else if (child.localName === "br") pieces.push({ text: "\n" });
    }
    if (paragraphs.indexOf(paragraph) < paragraphs.length - 1) pieces.push({ text: "\n" });
    runs.push(...pieces);
  }
  return runs.length ? runs : [{ text: descendants(body, "t").map(node => node.textContent ?? "").join("") }];
}
function paragraphStyle(body: Element, scaleX: number, fallbackColor: string): Partial<BlackboardStyle> {
  const props = first(body, "rPr") ?? first(body, "defRPr"), fontPt = Number(attr(props, "sz")) / 100;
  const color = directColor(first(props ?? body, "solidFill"), fallbackColor);
  const fontFace = attr(first(props ?? body, "latin"), "typeface").toLowerCase();
  const align = attr(first(body, "pPr"), "algn");
  return { stroke: color, fill: "transparent", strokeWidth: 0, fontSize: Math.max(8, Math.min(160, (fontPt || 18) * 12700 * scaleX)), fontWeight: attr(props, "b") === "1" ? 700 : 400, fontFamily: /serif|cambria|times|georgia/.test(fontFace) ? "serif" : "sans-serif", textAlign: align === "ctr" || align === "just" ? "center" : align === "r" ? "right" : "left", opacity: 1, dash: "solid" };
}
function bytesToDataUrl(bytes: Uint8Array, mimeType: BlackboardAsset["mimeType"]) { let binary = ""; for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return `data:${mimeType};base64,${btoa(binary)}`; }
function assetId() { return `asset-${uid()}`; }
function parsePptx(bytes: Uint8Array, fileName: string): PresentationImport {
  if (bytes.byteLength > MAX_FILE_BYTES) throw new Error("PowerPoint files must be smaller than 50 MB.");
  let expanded = 0; const unsupportedArchiveFeatures = new Set<string>();
  const entries = unzipSync(bytes, { filter: file => {
    expanded += file.originalSize;
    if (expanded > MAX_EXPANDED_BYTES) throw new Error("This PowerPoint expands beyond the 250 MB import limit.");
    if (file.name.startsWith("ppt/notesSlides/")) unsupportedArchiveFeatures.add("Speaker notes are not imported.");
    if (file.name.startsWith("ppt/charts/") || file.name.startsWith("ppt/diagrams/")) unsupportedArchiveFeatures.add("Charts and SmartArt are not converted.");
    if (file.name.startsWith("ppt/media/") && /\.(mp4|mov|wmv|mp3|wav)$/i.test(file.name)) unsupportedArchiveFeatures.add("Embedded audio and video are not imported.");
    return file.name === "ppt/presentation.xml" || file.name === "ppt/_rels/presentation.xml.rels" || /^ppt\/(slides\/|slides\/_rels\/|slideLayouts\/|media\/)/.test(file.name);
  } });
  const presentationBytes = entries["ppt/presentation.xml"];
  if (!presentationBytes) throw new Error("This file is not a readable PowerPoint presentation.");
  const presentation = parseXml(strFromU8(presentationBytes), "PowerPoint presentation"), presRels = relationshipMap(entries, "ppt/presentation.xml");
  const size = first(presentation, "sldSz"), sourceWidth = Number(attr(size, "cx", "12192000")), sourceHeight = Number(attr(size, "cy", "6858000"));
  const fit = Math.min(SLIDE_SIZE.width / sourceWidth, SLIDE_SIZE.height / sourceHeight), scaleX = fit, scaleY = fit, offsetX = (SLIDE_SIZE.width - sourceWidth * fit) / 2, offsetY = (SLIDE_SIZE.height - sourceHeight * fit) / 2;
  const slideNodes = descendants(presentation, "sldIdLst").flatMap(list => local(list, "sldId"));
  const slidePaths = slideNodes.map(node => presRels.get(relationshipId(node))?.target).filter((path): path is string => Boolean(path && entries[path]));
  const available = Object.keys(entries).filter(path => /^ppt\/slides\/slide\d+\.xml$/.test(path)).sort((a,b) => Number(a.match(/slide(\d+)/)?.[1]) - Number(b.match(/slide(\d+)/)?.[1]));
  const ordered = slidePaths.length ? slidePaths : available;
  if (!ordered.length) throw new Error("This PowerPoint contains no readable slides.");
  if (ordered.length > MAX_PPTX_SLIDES) throw new Error("PowerPoint presentations are limited to 500 slides.");
  const presentationTitle = fileName.replace(/\.pptx$/i, "").slice(0, 200) || "Imported presentation";
  const document = createSlideshowDocument(presentationTitle), slides = [], assets: BlackboardAsset[] = [], warnings = new Set<string>(unsupportedArchiveFeatures);
  for (let slideIndex = 0; slideIndex < ordered.length; slideIndex++) {
    const path = ordered[slideIndex]!, slideXml = parseXml(strFromU8(entries[path]!), `Slide ${slideIndex + 1}`), rels = relationshipMap(entries, path), spTree = first(slideXml, "spTree");
    const slide = createSlide("blank", `Slide ${slideIndex + 1}`); slide.objects = [];
    if (first(slideXml, "timing") || first(slideXml, "transition")) warnings.add("PowerPoint animations and slide transitions are not imported.");
    const bg = first(first(slideXml, "bg"), "solidFill"); if (bg) slide.background = directColor(bg, "#ffffff");
    const layoutPath = [...rels.values()].find(relation => relation.type.endsWith("/slideLayout"))?.target;
    const layoutXml = layoutPath && entries[layoutPath] ? parseXml(strFromU8(entries[layoutPath]), `Slide ${slideIndex + 1} layout`) : null;
    const layoutPlaceholders = new Map<string, { shape: Element; box: NonNullable<ReturnType<typeof boxFor>> }>();
    if (layoutXml) for (const layoutShape of descendants(layoutXml, "sp")) { const layoutBox = boxFor(layoutShape, scaleX, scaleY, offsetX, offsetY); if (layoutBox) for (const key of placeholderKey(layoutShape)) layoutPlaceholders.set(key, { shape: layoutShape, box: layoutBox }); }
    if (spTree && first(spTree, "grpSp")) warnings.add("Grouped PowerPoint objects are omitted; their components cannot be edited independently.");
    const shapes = spTree ? Array.from(spTree.children).filter(child => child.localName === "sp" || child.localName === "pic") : [];
    let title = "";
    for (const shape of shapes) {
      const picture = shape.localName === "pic", preset = attr(first(shape, "prstGeom"), "prst"), shapeType = preset === "ellipse" ? "ellipse" : preset === "line" || preset === "lineInv" ? "line" : preset === "rect" || preset === "roundRect" ? "rectangle" : null;
      const inherited = placeholderKey(shape).map(key => layoutPlaceholders.get(key)).find(Boolean);
      const rawBox = boxFor(shape, scaleX, scaleY, offsetX, offsetY) ?? inherited?.box;
      const box = rawBox && shapeType !== "line" ? { ...rawBox, width: Math.max(1, rawBox.width), height: Math.max(1, rawBox.height) } : rawBox;
      if (!box) { warnings.add("Some PowerPoint objects without explicit placement were omitted."); continue; }
      if (picture) {
        const blip = first(shape, "blip"), rel = rels.get(relationshipId(blip)), data = rel && entries[rel.target];
        if (!data || !rel) { warnings.add("Some linked or missing PowerPoint images were omitted."); continue; }
        const ext = rel.target.toLowerCase().split(".").pop(), mime = ext === "png" ? "image/png" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "svg" ? "image/svg+xml" : null;
        if (!mime) { warnings.add("PowerPoint images in unsupported formats were omitted; PNG, JPEG, and SVG are supported."); continue; }
        if (assets.length >= 250) throw new Error("PowerPoint import is limited to 250 embedded images.");
        const id = assetId(); assets.push({ id, mimeType: mime, dataUrl: bytesToDataUrl(data, mime), width: Math.max(1, Math.round(box.width)), height: Math.max(1, Math.round(box.height)) });
        const image = createObject("image", { ...box, assetId: id, alt: "Imported PowerPoint image", style: { fill: "transparent", strokeWidth: 0 } });
        slide.objects.push({ ...image, instanceId: uid(), lineageId: uid() } as SlideshowObject); continue;
      }
      const body = first(shape, "txBody"), rawRuns = body ? paragraphRuns(body) : [], rawText = rawRuns.map(run => run.text).join(""), text = rawText.trim(), leading = rawText.length - rawText.trimStart().length;
      let runOffset = 0; const textRuns = rawRuns.flatMap(run => { const start = Math.max(0, leading - runOffset), end = Math.min(run.text.length, leading + text.length - runOffset); runOffset += run.text.length; return end > start ? [{ ...run, text: run.text.slice(start, end) }] : []; });
      const fillNode = first(first(shape, "spPr"), "solidFill"), line = first(shape, "ln"), lineColor = directColor(first(line, "solidFill"), "#334155"), fillColor = fillNode ? directColor(fillNode, "#dbeafe") : "transparent";
      const phType = attr(first(shape, "ph"), "type"), shapeBody = first(shape, "txBody") ?? first(inherited?.shape ?? null, "txBody");
      if (shapeType) {
        const shapeStyle = { stroke: line ? lineColor : "#334155", fill: fillColor, strokeWidth: Math.max(0, Number(attr(line, "w")) * scaleX), opacity: 1, dash: "solid" as const, fontSize: 18, fontWeight: 400 as const, fontFamily: "sans-serif" as const, textAlign: "left" as const };
        if (shapeType === "line") { const obj = createObject("line", { ...box, points: [{ x: 0, y: 0 }, { x: box.width, y: box.height }], style: shapeStyle }); slide.objects.push({ ...obj, instanceId: uid(), lineageId: uid() } as SlideshowObject); }
        else { const obj = createObject(shapeType, { ...box, style: shapeStyle, rounded: preset === "roundRect" }); slide.objects.push({ ...obj, instanceId: uid(), lineageId: uid() } as SlideshowObject); }
      } else if (!text) { warnings.add("Some PowerPoint decorative shapes were omitted."); continue; }
      else warnings.add("Some PowerPoint shape styling was simplified to editable text.");
      if (text) {
        const id = `pptx-text-${uid()}`, groupId = shapeType && shapeType !== "line" ? `pptx-group-${uid()}` : undefined;
        if (groupId) { const target = slide.objects.at(-1); if (target) target.groupId = groupId; }
        const props = shapeBody ? paragraphStyle(shapeBody, scaleX, "#18345a") : {};
        const obj = createObject("text", { ...box, id, text, groupId, style: { ...props, ...(textRuns.some(run => run.bold || run.italic || run.underline) ? {} : {}) } });
        if (textRuns.some(run => run.bold || run.italic || run.underline)) (obj as Extract<BlackboardObject, { type: "text" }>).runs = textRuns;
        slide.objects.push({ ...obj, instanceId: uid(), lineageId: uid() } as SlideshowObject);
        if (!title && (phType === "title" || phType === "ctrTitle")) title = text;
        if (phType === "title" || phType === "ctrTitle") slide.objects[slide.objects.length - 1]!.layer = 10;
      }
    }
    if (!title) title = slide.objects.find((item): item is Extract<SlideshowObject, { type: "text" }> => item.type === "text")?.text.split("\n")[0]?.slice(0, 300) || `Slide ${slideIndex + 1}`;
    slide.title = title; slides.push(slide);
    for (const path of Object.keys(entries)) if (path.startsWith("ppt/charts/") || path.startsWith("ppt/diagrams/")) warnings.add("PowerPoint charts, SmartArt, animations, and transitions are not converted.");
  }
  if (!presRels.size) warnings.add("Slide order was inferred from file names because PowerPoint relationship metadata was unavailable.");
  document.title = presentationTitle; document.slides = slides; document.assets = assets;
  return { document: parseSlideshow(document), format: "pptx", warnings: [...warnings] };
}

async function importPdf(file: File, onProgress?: (message: string) => void): Promise<PresentationImport> {
  if (file.size > MAX_FILE_BYTES) throw new Error("PDF files must be smaller than 50 MB.");
  const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const data = new Uint8Array(await file.arrayBuffer()), loadingTask = pdfjs.getDocument({ data }), pdf = await loadingTask.promise;
  try {
    if (pdf.numPages > MAX_PDF_PAGES) throw new Error("PDF import is limited to 100 pages.");
    const presentationTitle = file.name.replace(/\.pdf$/i, "").slice(0, 200) || "Imported PDF", presentationDocument = createSlideshowDocument(presentationTitle), slides = [], assets: BlackboardAsset[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      onProgress?.(`Rendering PDF page ${pageNumber} of ${pdf.numPages}…`);
      const page = await pdf.getPage(pageNumber), baseViewport = page.getViewport({ scale: 1 }), scale = Math.min(2, 1600 / baseViewport.width, 1200 / baseViewport.height), viewport = page.getViewport({ scale });
      const canvas = window.document.createElement("canvas"); canvas.width = Math.max(1, Math.ceil(viewport.width)); canvas.height = Math.max(1, Math.ceil(viewport.height));
      const context = canvas.getContext("2d", { alpha: false }); if (!context) throw new Error(`Could not render PDF page ${pageNumber}.`);
      await page.render({ canvas, canvasContext: context, viewport, background: "#ffffff" }).promise;
      const dataUrl = canvas.toDataURL("image/jpeg", 0.9), id = assetId(), slide = createSlide("blank", `Page ${pageNumber}`);
      assets.push({ id, mimeType: "image/jpeg", dataUrl, width: canvas.width, height: canvas.height });
      const fit = Math.min(SLIDE_SIZE.width / canvas.width, SLIDE_SIZE.height / canvas.height), width = canvas.width * fit, height = canvas.height * fit;
      const image = createObject("image", { x: (SLIDE_SIZE.width - width) / 2, y: (SLIDE_SIZE.height - height) / 2, width, height, assetId: id, alt: `Imported PDF page ${pageNumber}`, locked: true, layer: -1000, style: { fill: "transparent", strokeWidth: 0 } });
      slide.objects = [{ ...image, instanceId: uid(), lineageId: uid() } as SlideshowObject];
      slide.title = `Page ${pageNumber}`; slides.push(slide); page.cleanup();
    }
    presentationDocument.title = presentationTitle; presentationDocument.slides = slides; presentationDocument.assets = assets;
    return { document: parseSlideshow(presentationDocument), format: "pdf", warnings: ["PDF pages are imported as locked background images. Add editable Lycium text, equations, shapes, and scientific objects over each page."] };
  } finally { await loadingTask.destroy(); }
}

export async function importPresentationFile(file: File, onProgress?: (message: string) => void): Promise<PresentationImport> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return importPdf(file, onProgress);
  if (name.endsWith(".pptx") || file.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation") { onProgress?.("Reading PowerPoint slides…"); return parsePptx(new Uint8Array(await file.arrayBuffer()), file.name); }
  if (name.endsWith(".json") || file.type === "application/json") return { document: parseSlideshow(JSON.parse(await file.text())), format: "json", warnings: [] };
  throw new Error("Choose a PowerPoint (.pptx), PDF (.pdf), or Lycium presentation JSON (.json) file.");
}
