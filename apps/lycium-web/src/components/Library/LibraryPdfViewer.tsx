"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Minus, Plus } from "lucide-react";

type PdfDocument = import("pdfjs-dist").PDFDocumentProxy;
type PdfLoadingTask = import("pdfjs-dist").PDFDocumentLoadingTask;
type PdfTextLayer = { render(): Promise<void>; cancel(): void };
type PdfDisplayModule = { TextLayer: new(options: { textContentSource: unknown; container: HTMLDivElement; viewport: unknown }) => PdfTextLayer };

export default function LibraryPdfViewer({ source, pageNumber, onPageChange, label, startPage, endPage, preferenceKey }: { source: string; pageNumber: number; onPageChange: (page: number) => void; label: string; startPage?: number; endPage?: number; preferenceKey?: string }) {
  const [document, setDocument] = useState<PdfDocument | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(1);
  const [fitMode, setFitMode] = useState<"width" | "page" | "custom">("width");
  const [containerWidth, setContainerWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const firstPage = Math.max(1, Math.floor(startPage ?? 1));
  const lastPage = Math.min(pageCount || Number.MAX_SAFE_INTEGER, Math.max(firstPage, Math.floor(endPage ?? pageCount ?? Number.MAX_SAFE_INTEGER)));
  const frameRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const fitScaleRef = useRef(1);
  const loadedPreferenceKey = useRef("");

  useEffect(() => {
    if (!preferenceKey || loadedPreferenceKey.current === preferenceKey) return;
    try {
      const saved = localStorage.getItem(preferenceKey);
      const preference = saved ? JSON.parse(saved) as { fitMode?: unknown; scale?: unknown } : null;
      if (preference?.fitMode === "width" || preference?.fitMode === "page") setFitMode(preference.fitMode);
      else if (preference?.fitMode === "custom" && typeof preference.scale === "number" && Number.isFinite(preference.scale)) {
        setFitMode("custom");
        setScale(Math.max(.2, Math.min(4, preference.scale)));
      }
    } catch { /* Saved view preferences are optional. */ }
    loadedPreferenceKey.current = preferenceKey;
  }, [preferenceKey]);

  useEffect(() => {
    if (!preferenceKey || loadedPreferenceKey.current !== preferenceKey) return;
    try { localStorage.setItem(preferenceKey, JSON.stringify({ fitMode, scale })); } catch { /* View preferences are optional. */ }
  }, [fitMode, preferenceKey, scale]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(entries => { setContainerWidth(entries[0]?.contentRect.width ?? 0); setContainerHeight(entries[0]?.contentRect.height ?? 0); });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let live = true;
    let loadingTask: PdfLoadingTask | null = null;
    setBusy(true);
    setError("");
    setDocument(null);
    void import("pdfjs-dist/build/pdf.mjs").then(pdfjs => {
      if (!live) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      loadingTask = pdfjs.getDocument({ url: source, rangeChunkSize: 65536, disableAutoFetch: true, disableStream: true });
      return loadingTask.promise.then(pdf => {
        if (!live) return;
        setDocument(pdf);
        setPageCount(pdf.numPages);
        setBusy(false);
      });
    }).catch(reason => { if (live) { setError(reason instanceof Error ? reason.message : "The original PDF could not be opened."); setBusy(false); } });
    return () => { live = false; void loadingTask?.destroy(); };
  }, [source]);
  useEffect(() => {
    if (!document || !containerWidth || !canvasRef.current || !textLayerRef.current) return;
    let live = true;
    let renderTask: { cancel(): void; promise: Promise<unknown> } | null = null;
    let textLayer: PdfTextLayer | null = null;
    void document.getPage(Math.min(lastPage, Math.max(firstPage, pageNumber))).then(async page => {
      if (!live || !canvasRef.current || !textLayerRef.current) return;
      const base = page.getViewport({ scale: 1 });
      const fitWidth = Math.max(.2, (containerWidth - 32) / base.width);
      const fittedScale = fitMode === "page" ? Math.max(.2, Math.min(fitWidth, (containerHeight - 32) / base.height)) : fitWidth;
      fitScaleRef.current = fittedScale;
      const viewport = page.getViewport({ scale: fitMode === "custom" ? scale : fittedScale });
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Canvas rendering is unavailable in this browser.");
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(viewport.width * pixelRatio);
      canvas.height = Math.ceil(viewport.height * pixelRatio);
      canvas.style.width = String(viewport.width) + "px";
      canvas.style.height = String(viewport.height) + "px";
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      const textContainer = textLayerRef.current;
      textContainer.replaceChildren();
      textContainer.style.width = String(viewport.width) + "px";
      textContainer.style.height = String(viewport.height) + "px";
      renderTask = page.render({ canvas, canvasContext: context, viewport, background: "#ffffff" });
      // A page/zoom change can cancel rendering while getTextContent is still
      // pending. Attach rejection handling now so PDF.js cancellation cannot
      // surface as an unhandled browser rejection.
      const renderPromise = renderTask.promise.catch(reason => {
        if ((reason as { name?: string })?.name === "RenderingCancelledException") return;
        throw reason;
      });
      const content = await page.getTextContent();
      if (!live || !textLayerRef.current) return;
      const pdfjs = await import("pdfjs-dist/build/pdf.mjs") as unknown as PdfDisplayModule;
      const currentTextLayer = new pdfjs.TextLayer({ textContentSource: content, container: textContainer, viewport });
      textLayer = currentTextLayer;
      await Promise.all([renderPromise, currentTextLayer.render()]);
    }).catch(reason => { if (live && (reason as { name?: string })?.name !== "RenderingCancelledException") setError(reason instanceof Error ? reason.message : "This PDF page could not be rendered."); });
    return () => { live = false; renderTask?.cancel(); textLayer?.cancel(); };
  }, [document, pageCount, pageNumber, scale, fitMode, containerWidth, containerHeight, firstPage, lastPage]);

  const changeFit = (value: string) => {
    if (value === "width" || value === "page") { setFitMode(value); setScale(1); }
    else { setFitMode("custom"); setScale(1); }
  };
  const zoom = (factor: number) => { const wasFit = fitMode !== "custom"; setFitMode("custom"); setScale(value => Math.max(.2, Math.min(4, Number(((wasFit ? fitScaleRef.current : value) * factor).toFixed(2))))); };

  return <section className="library-pdf-viewer" aria-label={"Original PDF: " + label}>
    <div className="library-pdf-toolbar">
      <span>{label}</span>
      <div className="library-pdf-controls">
        <button aria-label="Previous PDF page" disabled={pageNumber <= firstPage} onClick={() => onPageChange(Math.max(firstPage, pageNumber - 1))}><ArrowLeft size={16}/></button>
        <label><span className="visually-hidden">PDF page number</span><input aria-label="PDF page number" type="number" min={firstPage} max={lastPage === Number.MAX_SAFE_INTEGER ? pageCount || undefined : lastPage} value={pageNumber} onChange={event => onPageChange(Math.min(lastPage, Math.max(firstPage, Number(event.target.value) || firstPage)))}/><span> / {pageCount || "…"}</span></label>
        <button aria-label="Next PDF page" disabled={pageNumber >= lastPage} onClick={() => onPageChange(Math.min(lastPage, pageNumber + 1))}><ArrowRight size={16}/></button>
        <span className="library-pdf-separator"/>
        <label className="library-pdf-fit"><span className="visually-hidden">PDF sizing</span><select aria-label="PDF sizing" value={fitMode === "custom" && scale === 1 ? "actual" : fitMode} onChange={event => changeFit(event.target.value)}><option value="width">Fit width</option><option value="page">Fit page</option><option value="actual">Actual size</option><option value="custom">Custom zoom</option></select></label>
        <button aria-label="Zoom out original PDF" onClick={() => zoom(1 / 1.15)}><Minus size={15}/></button>
        {fitMode === "custom" && <span aria-label="PDF zoom percentage">{Math.round(scale * 100)}%</span>}
        <button aria-label="Zoom in original PDF" onClick={() => zoom(1.15)}><Plus size={15}/></button>
      </div>
    </div>
    {error ? <p className="library-pdf-error" role="alert">{error}</p> : busy ? <p role="status" className="library-pdf-loading">Loading original document…</p> : null}
    <div className="library-pdf-frame" ref={frameRef}>
      <div className="library-pdf-page" style={{ visibility: busy || error ? "hidden" : "visible" }}>
        <canvas ref={canvasRef} aria-hidden="true"/>
        <div ref={textLayerRef} className="library-pdf-text-layer textLayer" aria-label={"Text on page " + pageNumber}/>
      </div>
    </div>
  </section>;
}
