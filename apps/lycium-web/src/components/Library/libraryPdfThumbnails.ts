type PdfDocument = import("pdfjs-dist").PDFDocumentProxy;
type PdfSource = { document: PdfDocument | null; listeners: Set<() => void> };

const sources = new Map<string, PdfSource>();
const rendered = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();
const MAX_CACHED_THUMBNAILS = 100;

export function registerPdfThumbnailSource(source: string, document: PdfDocument) {
  const current = sources.get(source);
  if (current?.document !== document) {
    sources.set(source, { document, listeners: current?.listeners ?? new Set() });
    if (current) {
      for (const key of rendered.keys()) if (key.startsWith(`${source}:`)) rendered.delete(key);
      for (const key of pending.keys()) if (key.startsWith(`${source}:`)) pending.delete(key);
    }
  }
  for (const listener of sources.get(source)!.listeners) listener();
}

export function unregisterPdfThumbnailSource(source: string, document: PdfDocument) {
  if (sources.get(source)?.document === document) sources.get(source)!.document = null;
}

export function subscribePdfThumbnailSource(source: string, listener: () => void) {
  const entry = sources.get(source) ?? { document: null, listeners: new Set<() => void>() };
  entry.listeners.add(listener);
  sources.set(source, entry);
  return () => {
    entry.listeners.delete(listener);
    if (!entry.document && entry.listeners.size === 0) sources.delete(source);
  };
}

export function renderPdfThumbnail(source: string, pageNumber: number): Promise<string | null> {
  const key = `${source}:${pageNumber}`;
  const cached = rendered.get(key);
  if (cached) {
    rendered.delete(key);
    rendered.set(key, cached);
    return Promise.resolve(cached);
  }
  const ongoing = pending.get(key);
  if (ongoing) return ongoing;
  const document = sources.get(source)?.document;
  if (!document) return Promise.resolve(null);

  const task = document.getPage(pageNumber).then(async page => {
    if (sources.get(source)?.document !== document) return null;
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 88 / base.width });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return null;
    await page.render({ canvas, canvasContext: context, viewport, background: "#fff" }).promise;
    if (sources.get(source)?.document !== document) return null;
    const image = canvas.toDataURL("image/webp", 0.72);
    canvas.width = 0;
    canvas.height = 0;
    rendered.set(key, image);
    while (rendered.size > MAX_CACHED_THUMBNAILS) rendered.delete(rendered.keys().next().value!);
    return image;
  }).catch(() => null).finally(() => {
    if (pending.get(key) === task) pending.delete(key);
  });
  pending.set(key, task);
  return task;
}
