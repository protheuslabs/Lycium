"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Maximize, Minimize, Minus, Plus, Search, X } from "lucide-react";
import { registerPdfThumbnailSource, unregisterPdfThumbnailSource } from "./libraryPdfThumbnails";
import "./libraryPdfFind.css";
import type { LibraryAnnotation } from "./libraryAnnotations";
import { readPdfOutline, type PdfOutlineEntry } from "./libraryPdfOutline";
import { useNarrationHighlight } from "./libraryNarrationHighlight";

type PdfDocument = import("pdfjs-dist").PDFDocumentProxy;
type PdfLoadingTask = import("pdfjs-dist").PDFDocumentLoadingTask;
type PdfPage = import("pdfjs-dist").PDFPageProxy;
type PdfTextLayer = { render(): Promise<void>; cancel(): void };
type PdfDisplayModule = { TextLayer: new(options: { textContentSource: unknown; container: HTMLDivElement; viewport: unknown }) => PdfTextLayer };
type FitMode = "width" | "page" | "custom";
type PdfSearchMatch = { page: number; offset: number; excerpt: string };

export default function LibraryPdfViewer({ source, pageNumber, onPageChange, label, startPage, endPage, preferenceKey, disableRange = false, annotations = [], annotationFocus, onOutline, onPageText, narratedSentence = "" }: { source: string; pageNumber: number; onPageChange: (page: number) => void; label: string; startPage?: number; endPage?: number; preferenceKey?: string; disableRange?: boolean; annotations?: LibraryAnnotation[]; annotationFocus?: { id: string; request: number } | null; onOutline?: (outline: PdfOutlineEntry[]) => void; onPageText?: (text: string, page: number) => void; narratedSentence?: string }) {
  const [document, setDocument] = useState<PdfDocument | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(1);
  const [fitMode, setFitMode] = useState<FitMode>("width");
  const [spread, setSpread] = useState(false);
  const [singlePage, setSinglePage] = useState(false);
  const [containerWidth, setContainerWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [busy, setBusy] = useState(true);
  const [estimatedRatio, setEstimatedRatio] = useState(8.5 / 11);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findTerm, setFindTerm] = useState("");
  const [findMatches, setFindMatches] = useState<PdfSearchMatch[]>([]);
  const [findIndex, setFindIndex] = useState(0);
  const pendingFindFocus = useRef(false);
  const [findStatus, setFindStatus] = useState<"idle" | "searching" | "done" | "error" | "limited">("idle");
  const firstPage = Math.max(1, Math.floor(startPage ?? 1));
  const lastPage = Math.min(pageCount || Number.MAX_SAFE_INTEGER, Math.max(firstPage, Math.floor(endPage ?? pageCount ?? Number.MAX_SAFE_INTEGER)));
  const frameRef = useRef<HTMLDivElement | null>(null);
  useNarrationHighlight(frameRef, narratedSentence);
  const viewerRef = useRef<HTMLElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const fitScaleRef = useRef(1);
  const activePageRef = useRef(0);
  const lastRequestedPageRef = useRef(0);
  const loadedPreferenceKey = useRef("");
  const [hydratedPreferenceKey, setHydratedPreferenceKey] = useState("");
  const focusedAnnotationRequest = useRef<number | null>(null);
  const handlePageError = useCallback((message: string) => setError(message), []);
  useEffect(() => {
    if (!document || !onPageText || pageNumber < firstPage || pageNumber > lastPage) return;
    let live = true;
    void document.getPage(pageNumber).then(page => page.getTextContent()).then(content => {
      if (live) onPageText(content.items.map(item => "str" in item ? item.str : "").join(" ").trim(), pageNumber);
    }).catch(() => { if (live) onPageText("", pageNumber); });
    return () => { live = false; };
  }, [document, firstPage, lastPage, onPageText, pageNumber]);
  useEffect(() => {
    let live = true;
    if (document && onOutline) void readPdfOutline(document, firstPage, lastPage).then(entries => {
      if (live) onOutline(entries);
    }).catch(() => { if (live) onOutline([]); });
    return () => { live = false; };
  }, [document, firstPage, lastPage, onOutline]);

  useEffect(() => {
    const sync = () => setFullscreen(globalThis.document.fullscreenElement === viewerRef.current);
    globalThis.document.addEventListener("fullscreenchange", sync);
    return () => globalThis.document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = async () => {
    setFullscreenError("");
    try {
      if (globalThis.document.fullscreenElement === viewerRef.current) await globalThis.document.exitFullscreen();
      else if (viewerRef.current?.requestFullscreen) await viewerRef.current.requestFullscreen();
      else setFullscreenError("Fullscreen is not supported in this browser.");
    } catch { setFullscreenError("Fullscreen could not be opened."); }
  };

  useEffect(() => {
    const frame = frameRef.current;
    const api = globalThis as unknown as { Highlight?: new (...ranges: Range[]) => unknown; CSS?: { highlights?: Map<string, unknown> } };
    if (!frame || !api.Highlight || !api.CSS?.highlights) return;
    const registry = api.CSS.highlights;
    const Highlight = api.Highlight;
    const colors = ["yellow", "green", "blue", "pink"] as const;
    const update = () => {
      const ranges: Record<string, Range[]> = { yellow: [], green: [], blue: [], pink: [] };
      for (const layer of frame.querySelectorAll<HTMLElement>(".library-pdf-text-layer")) {
        const page = Number(layer.closest<HTMLElement>("[data-pdf-page]")?.dataset.pdfPage);
        const relevant = annotations.filter(ann => ann.pageNumber === page && ann.quote.trim());
        if (!relevant.length) continue;
        const walker = layer.ownerDocument.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
        const nodes: { node: Text; start: number; end: number }[] = [];
        let text = "";
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const value = node.textContent ?? "";
          if (!value) continue;
          if (text) text += " ";
          const start = text.length;
          text += value;
          nodes.push({ node: node as Text, start, end: text.length });
        }
        for (const ann of relevant) {
          const quote = ann.quote.replace(/\s+/g, " ").trim();
          const preferredOffset = ann.pageTextOffset;
          const offset = typeof preferredOffset === "number" && text.slice(preferredOffset, preferredOffset + quote.length) === quote ? preferredOffset : text.indexOf(quote);
          if (offset < 0) continue;
          const start = nodes.find(entry => entry.end > offset);
          const end = nodes.find(entry => entry.end >= offset + quote.length);
          if (!start || !end || offset < start.start) continue;
          const range = new Range();
          range.setStart(start.node, offset - start.start);
          range.setEnd(end.node, offset + quote.length - end.start);
          ranges[ann.color]?.push(range);
          if (annotationFocus?.id === ann.id && focusedAnnotationRequest.current !== annotationFocus.request) {
            const rect = range.getBoundingClientRect();
            if (rect.width || rect.height) {
              const frameRect = frame.getBoundingClientRect();
              frame.scrollTo({ top: frame.scrollTop + rect.top - frameRect.top - frame.clientHeight / 2, behavior: "auto" });
              focusedAnnotationRequest.current = annotationFocus.request;
            }
          }
        }
      }
      for (const color of colors) registry.set(`library-annotation-${color}`, new Highlight(...ranges[color]!));
    };
    let scheduled = 0;
    const observer = new MutationObserver(() => { cancelAnimationFrame(scheduled); scheduled = requestAnimationFrame(update); });
    update();
    observer.observe(frame, { childList: true, subtree: true });
    return () => { observer.disconnect(); cancelAnimationFrame(scheduled); for (const color of colors) registry.delete(`library-annotation-${color}`); };
  }, [annotations, annotationFocus]);

  useEffect(() => {
    const frame = frameRef.current;
    const highlightApi = globalThis as unknown as {
      Highlight?: new (...ranges: Range[]) => unknown;
      CSS?: { highlights?: Map<string, unknown> };
    };
    const registry = highlightApi.CSS?.highlights;
    const Highlight = highlightApi.Highlight;
    if (!frame || !registry || !Highlight || !findOpen || !findTerm) return;
    const update = () => {
      const ranges: Range[] = [];
      const activeRanges: Range[] = [];
      const selected = findMatches[findIndex];
      const term = findTerm.toLocaleLowerCase();
      for (const layer of frame.querySelectorAll<HTMLElement>(".library-pdf-text-layer")) {
        const nodes: { node: Text; start: number; end: number }[] = [];
        const walker = layer.ownerDocument.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
        let text = "";
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const value = node.textContent ?? "";
          if (!value) continue;
          if (text) text += " ";
          const start = text.length;
          text += value;
          nodes.push({ node: node as Text, start, end: text.length });
        }
        const lower = text.toLocaleLowerCase();
        for (let offset = lower.indexOf(term); offset >= 0; offset = lower.indexOf(term, offset + term.length)) {
          const start = nodes.find(entry => entry.end > offset);
          const end = nodes.find(entry => entry.end >= offset + term.length);
          if (!start || !end || offset < start.start) continue;
          const range = new Range();
          range.setStart(start.node, offset - start.start);
          range.setEnd(end.node, offset + term.length - end.start);
          ranges.push(range);
          const pageNumber = Number(layer.closest<HTMLElement>("[data-pdf-page]")?.dataset.pdfPage);
          if (selected?.page === pageNumber && selected.offset === offset) {
            activeRanges.push(range);
            if (pendingFindFocus.current) {
              const rect = range.getBoundingClientRect();
              const frameRect = frame.getBoundingClientRect();
              if (rect.width || rect.height) {
                frame.scrollTo({ top: frame.scrollTop + rect.top - frameRect.top - frame.clientHeight / 2 });
                pendingFindFocus.current = false;
              }
            }
          }
        }
      }
      registry.set("library-pdf-find", new Highlight(...ranges));
      registry.set("library-pdf-find-active", new Highlight(...activeRanges));
    };
    let scheduled = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(scheduled);
      scheduled = requestAnimationFrame(update);
    });
    update();
    observer.observe(frame, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(scheduled);
      registry.delete("library-pdf-find");
      registry.delete("library-pdf-find-active");
    };
  }, [findOpen, findTerm, findIndex, findMatches]);

  useEffect(() => {
    if (!document || !findOpen || !findTerm) return;
    let live = true;
    setFindMatches([]);
    setFindIndex(0);
    setFindStatus("searching");
    const search = async () => {
      const matches: PdfSearchMatch[] = [];
      for (let number = firstPage; number <= Math.min(lastPage, document.numPages); number++) {
        const page = await document.getPage(number);
        const content = await page.getTextContent();
        if (!live) return;
        const text = content.items.map(item => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ");
        const lower = text.toLocaleLowerCase();
        const term = findTerm.toLocaleLowerCase();
        let offset = lower.indexOf(term);
        while (offset >= 0) {
          matches.push({ page: number, offset, excerpt: `${offset > 50 ? "…" : ""}${text.slice(Math.max(0, offset - 50), offset)}${text.slice(offset, offset + term.length)}${text.slice(offset + term.length, offset + term.length + 70)}${offset + term.length + 70 < text.length ? "…" : ""}` });
          if (matches.length >= 200) { setFindMatches(matches); setFindStatus("limited"); return; }
          offset = lower.indexOf(term, offset + term.length);
        }
      }
      if (live) { setFindMatches(matches); setFindStatus("done"); }
    };
    void search().catch(() => { if (live) setFindStatus("error"); });
    return () => { live = false; };
  }, [document, findOpen, findTerm, firstPage, lastPage]);

  useEffect(() => {
    if (!preferenceKey || loadedPreferenceKey.current === preferenceKey) return;
    try {
      const saved = localStorage.getItem(preferenceKey);
      const preference = saved ? JSON.parse(saved) as { fitMode?: unknown; scale?: unknown; spread?: unknown; singlePage?: unknown } : null;
      setSpread(preference?.spread === true);
      setSinglePage(preference?.spread !== true && preference?.singlePage === true);
      if (preference?.fitMode === "width" || preference?.fitMode === "page") setFitMode(preference.fitMode);
      else if (preference?.fitMode === "custom" && typeof preference.scale === "number" && Number.isFinite(preference.scale)) {
        setFitMode("custom");
        setScale(Math.max(.2, Math.min(4, preference.scale)));
      }
    } catch { /* Saved view preferences are optional. */ }
    loadedPreferenceKey.current = preferenceKey;
    setHydratedPreferenceKey(preferenceKey);
  }, [preferenceKey]);

  useEffect(() => {
    if (!preferenceKey || hydratedPreferenceKey !== preferenceKey) return;
    try { localStorage.setItem(preferenceKey, JSON.stringify({ fitMode, scale, spread, singlePage })); } catch { /* View preferences are optional. */ }
  }, [fitMode, hydratedPreferenceKey, preferenceKey, scale, spread, singlePage]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(entries => {
      setContainerWidth(entries[0]?.contentRect.width ?? 0);
      setContainerHeight(entries[0]?.contentRect.height ?? 0);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    let loadingTask: PdfLoadingTask | null = null;
    let loadedDocument: PdfDocument | null = null;
    setBusy(true);
    setError("");
    setDocument(null);
    void import("pdfjs-dist/build/pdf.mjs").then(pdfjs => {
      if (!live) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      loadingTask = pdfjs.getDocument({ url: source, rangeChunkSize: 65536, disableAutoFetch: true, disableStream: true, disableRange });
      return loadingTask.promise.then(pdf => {
        if (!live) return;
        loadedDocument = pdf;
        registerPdfThumbnailSource(source, pdf);
        setDocument(pdf);
        setPageCount(pdf.numPages);
        setBusy(false);
      });
    }).catch(reason => { if (live) { setError(reason instanceof Error ? reason.message : "The original PDF could not be opened."); setBusy(false); } });
    return () => {
      live = false;
      if (loadedDocument) unregisterPdfThumbnailSource(source, loadedDocument);
      void loadingTask?.destroy();
    };
  }, [disableRange, source, loadAttempt]);

  const goToPage = useCallback((requestedPage: number) => {
    const clamped = Math.max(firstPage, Math.min(lastPage, Math.floor(requestedPage) || firstPage));
    const target = spread ? firstPage + Math.floor((clamped - firstPage) / 2) * 2 : clamped;
    activePageRef.current = target;
    lastRequestedPageRef.current = target;
    onPageChange(target);
    const frame = frameRef.current;
    const page = frame?.querySelector<HTMLElement>(`[data-pdf-page="${target}"]`);
    if (singlePage && frame) {
      frame.scrollTo({ top: 0 });
    } else if (frame && page) {
      const frameTop = frame.getBoundingClientRect().top;
      frame.scrollTo({ top: frame.scrollTop + page.getBoundingClientRect().top - frameTop - 12, behavior: "auto" });
    }
  }, [firstPage, lastPage, onPageChange, spread, singlePage]);

  useEffect(() => {
    if (busy || !document) return;
    if (singlePage) {
      frameRef.current?.scrollTo({ top: 0 });
      return;
    }
    if (!lastRequestedPageRef.current) {
      goToPage(pageNumber);
      return;
    }
    if (pageNumber !== activePageRef.current || (spread && (pageNumber - firstPage) % 2 !== 0)) goToPage(pageNumber);
  }, [busy, document, firstPage, goToPage, pageNumber, spread, singlePage]);

  const updateVisiblePage = useCallback(() => {
    if (singlePage) return;
    const frame = frameRef.current;
    if (!frame) return;
    const bounds = frame.getBoundingClientRect();
    const targetY = bounds.top + Math.min(bounds.height * .35, 180);
    const pages = Array.from(frame.querySelectorAll<HTMLElement>("[data-pdf-page]"));
    const page = pages.find(candidate => {
      const rect = candidate.getBoundingClientRect();
      return rect.top <= targetY && rect.bottom > targetY;
    }) ?? pages.find(candidate => candidate.getBoundingClientRect().top > targetY);
    const pageNumberValue = Number(page?.dataset.pdfPage);
    if (Number.isInteger(pageNumberValue) && pageNumberValue >= firstPage && pageNumberValue <= lastPage && activePageRef.current !== pageNumberValue) {
      activePageRef.current = pageNumberValue;
      lastRequestedPageRef.current = pageNumberValue;
      onPageChange(pageNumberValue);
    }
  }, [firstPage, lastPage, onPageChange, singlePage]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let animationFrame = 0;
    const schedule = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(updateVisiblePage);
    };
    frame.addEventListener("scroll", schedule, { passive: true });
    return () => { frame.removeEventListener("scroll", schedule); cancelAnimationFrame(animationFrame); };
  }, [updateVisiblePage]);

  useEffect(() => {
    if (!document || !containerWidth) return;
    let live = true;
    void document.getPage(firstPage).then(page => {
      if (!live) return;
      const base = page.getViewport({ scale: 1 });
      setEstimatedRatio(base.width / base.height);
      const fitWidth = Math.max(.2, (containerWidth - 32) / base.width);
      fitScaleRef.current = fitMode === "page" ? Math.max(.2, Math.min(fitWidth, (containerHeight - 32) / base.height)) : fitWidth;
    }).catch(() => { /* The visible page provides the actionable rendering error. */ });
    return () => { live = false; };
  }, [containerHeight, containerWidth, document, firstPage, fitMode]);

  const changeFit = (value: string) => {
    if (value === "width" || value === "page") { setFitMode(value); setScale(1); }
    else { setFitMode("custom"); setScale(1); }
  };
  const zoom = (factor: number) => { const wasFit = fitMode !== "custom"; setFitMode("custom"); setScale(value => Math.max(.2, Math.min(4, Number(((wasFit ? fitScaleRef.current : value) * factor).toFixed(2))))); };
  const selectMatch = (index: number) => {
    if (!findMatches.length) return;
    const next = (index + findMatches.length) % findMatches.length;
    pendingFindFocus.current = true;
    setFindIndex(next);
    goToPage(findMatches[next]!.page);
  };

  return <section ref={viewerRef} className="library-pdf-viewer" aria-label={"Original PDF: " + label}>
    <div className="library-pdf-toolbar">
      <span>{label}</span>
      <div className="library-pdf-controls">
        <button aria-label="Previous PDF page" disabled={pageNumber <= firstPage} onClick={() => goToPage(pageNumber - (spread ? 2 : 1))}><ArrowLeft size={16}/></button>
        <label><span className="visually-hidden">PDF page number</span><input aria-label="PDF page number" type="number" min={firstPage} max={lastPage === Number.MAX_SAFE_INTEGER ? pageCount || undefined : lastPage} value={pageNumber} onChange={event => goToPage(Number(event.target.value) || firstPage)}/><span> / {pageCount || "…"}</span></label>
        <button aria-label="Next PDF page" disabled={pageNumber + (spread ? 1 : 0) >= lastPage} onClick={() => goToPage(pageNumber + (spread ? 2 : 1))}><ArrowRight size={16}/></button>
        <span className="library-pdf-separator"/>
        <button type="button" aria-label="Find in original PDF" aria-expanded={findOpen} onClick={() => setFindOpen(open => !open)}><Search size={16}/></button>
        <label><span className="visually-hidden">PDF layout</span><select aria-label="PDF layout" value={spread ? "spread" : singlePage ? "single" : "continuous"} onChange={event => {
          lastRequestedPageRef.current = 0;
          setSpread(event.target.value === "spread");
          setSinglePage(event.target.value === "single");
        }}><option value="continuous">Continuous</option><option value="single">Single page</option><option value="spread">Two-page spread</option></select></label>
        <label className="library-pdf-fit"><span className="visually-hidden">PDF sizing</span><select aria-label="PDF sizing" value={fitMode === "custom" && scale === 1 ? "actual" : fitMode} onChange={event => changeFit(event.target.value)}><option value="width">Fit width</option><option value="page">Fit page</option><option value="actual">Actual size</option><option value="custom">Custom zoom</option></select></label>
        <button aria-label="Zoom out original PDF" onClick={() => zoom(1 / 1.15)}><Minus size={15}/></button>
        {fitMode === "custom" && <span aria-label="PDF zoom percentage">{Math.round(scale * 100)}%</span>}
        <button aria-label="Zoom in original PDF" onClick={() => zoom(1.15)}><Plus size={15}/></button>
        <button type="button" aria-label={fullscreen ? "Exit PDF fullscreen" : "Enter PDF fullscreen"} aria-pressed={fullscreen} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize size={16}/> : <Maximize size={16}/>}</button>
      </div>
    </div>
    {fullscreenError && <p role="status" className="library-pdf-loading">{fullscreenError}</p>}
    {findOpen && <div className="library-pdf-find" role="search" aria-label="Find in original PDF">
      <form onSubmit={event => { event.preventDefault(); const term = findQuery.trim(); setFindTerm(term); if (!term) { setFindMatches([]); setFindStatus("idle"); } else if (term === findTerm && findMatches.length) selectMatch(0); }}>
        <input aria-label="Find text in PDF" placeholder="Find in this PDF" value={findQuery} onChange={event => setFindQuery(event.target.value)} />
        <button type="submit" disabled={!document || !findQuery.trim()}>Find</button>
      </form>
      <span role="status">{findStatus === "searching" ? "Searching…" : findStatus === "error" ? "PDF text search failed." : findStatus === "limited" ? "200+ matches" : findStatus === "done" ? `${findMatches.length} matches` : ""}</span>
      <button type="button" aria-label="Previous PDF match" disabled={!findMatches.length} onClick={() => selectMatch(findIndex - 1)}><ArrowLeft size={15}/></button>
      <button type="button" aria-label="Next PDF match" disabled={!findMatches.length} onClick={() => selectMatch(findIndex + 1)}><ArrowRight size={15}/></button>
      <button type="button" aria-label="Close PDF search" onClick={() => setFindOpen(false)}><X size={15}/></button>
      {findMatches.length > 0 && <div className="library-pdf-find-results" aria-label="PDF search matches">
        {findMatches.map((match, index) => <button key={`${match.page}:${index}`} type="button" aria-current={index === findIndex ? "true" : undefined} onClick={() => selectMatch(index)}>p. {match.page} · {match.excerpt}</button>)}
      </div>}
    </div>}
    {error ? (
      <div className="library-pdf-error" role="alert">
        <p>Could not open this PDF. {error}</p>
        <button type="button" onClick={() => {
          lastRequestedPageRef.current = 0;
          activePageRef.current = 0;
          setLoadAttempt(attempt => attempt + 1);
        }}>Retry PDF</button>
        {/^https?:\/\//i.test(source) && (
          <a href={source} target="_blank" rel="noreferrer">
            Open document directly on external host
          </a>
        )}
      </div>
    ) : busy ? (
      <p role="status" className="library-pdf-loading">Loading original document…</p>
    ) : null}
    <div className="library-pdf-frame" ref={frameRef} tabIndex={0} role="region" aria-label="Scrollable original document pages" onKeyDown={event => {
      if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || !document) return;
      const step = spread ? 2 : 1;
      const target = event.key === "ArrowLeft" || event.key === "PageUp" ? pageNumber - step
        : event.key === "ArrowRight" || event.key === "PageDown" ? pageNumber + step
        : event.key === "Home" ? firstPage : event.key === "End" ? lastPage : null;
      if (target !== null) { event.preventDefault(); goToPage(target); }
    }}>
      {document && !busy && <div className={`library-pdf-page-list${spread ? " is-spread" : ""}`} style={{ "--pdf-page-ratio": estimatedRatio } as React.CSSProperties}>
        {(singlePage ? [Math.max(firstPage, Math.min(lastPage, pageNumber))] : Array.from({ length: Math.max(0, lastPage - firstPage + 1) }, (_, index) => firstPage + index)).map(number => <PdfPageView key={`${source}:${number}`} document={document} pageNumber={number} containerWidth={spread ? Math.max(1, (containerWidth - 16) / 2) : containerWidth} containerHeight={containerHeight} fitMode={fitMode} scale={scale} onError={handlePageError}/>) }
      </div>}
    </div>
  </section>;
}

function PdfPageView({ document, pageNumber, containerWidth, containerHeight, fitMode, scale, onError }: { document: PdfDocument; pageNumber: number; containerWidth: number; containerHeight: number; fitMode: FitMode; scale: number; onError: (message: string) => void }) {
  const [nearViewport, setNearViewport] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = wrapperRef.current;
    const root = node?.closest(".library-pdf-frame") ?? null;
    if (!node || !root) return;
    const observer = new IntersectionObserver(entries => setNearViewport(Boolean(entries[0]?.isIntersecting)), { root, rootMargin: "900px 0px", threshold: 0 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current, textContainer = textLayerRef.current;
    if (!nearViewport || !containerWidth || !canvas || !textContainer) return;
    let live = true;
    let renderTask: { cancel(): void; promise: Promise<unknown> } | null = null;
    let textLayer: PdfTextLayer | null = null;
    void document.getPage(pageNumber).then(async (page: PdfPage) => {
      if (!live || !canvasRef.current || !textLayerRef.current) return;
      const base = page.getViewport({ scale: 1 });
      const fitWidth = Math.max(.2, (containerWidth - 32) / base.width);
      const pageFit = containerHeight > 0 ? Math.max(.2, Math.min(fitWidth, (containerHeight - 32) / base.height)) : fitWidth;
      const viewport = page.getViewport({ scale: fitMode === "custom" ? scale : fitMode === "page" ? pageFit : fitWidth });
      setSize({ width: viewport.width, height: viewport.height });
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Canvas rendering is unavailable in this browser.");
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(viewport.width * pixelRatio);
      canvas.height = Math.ceil(viewport.height * pixelRatio);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      textContainer.replaceChildren();
      textContainer.style.width = `${viewport.width}px`;
      textContainer.style.height = `${viewport.height}px`;
      renderTask = page.render({ canvas, canvasContext: context, viewport, background: "#ffffff" });
      const renderPromise = renderTask.promise.catch(reason => {
        if ((reason as { name?: string })?.name === "RenderingCancelledException") return;
        throw reason;
      });
      const content = await page.getTextContent();
      if (!live || !textLayerRef.current) return;
      const pdfjs = await import("pdfjs-dist/build/pdf.mjs") as unknown as PdfDisplayModule;
      textLayer = new pdfjs.TextLayer({ textContentSource: content, container: textContainer, viewport });
      await Promise.all([renderPromise, textLayer.render()]);
    }).catch(reason => { if (live && (reason as { name?: string })?.name !== "RenderingCancelledException") onError(reason instanceof Error ? reason.message : `PDF page ${pageNumber} could not be rendered.`); });
    return () => { live = false; renderTask?.cancel(); textLayer?.cancel(); };
  }, [containerHeight, containerWidth, document, fitMode, nearViewport, onError, pageNumber, scale]);

  const style = size ? { width: size.width, height: size.height } : { aspectRatio: "var(--pdf-page-ratio)", width: "min(100%, 850px)" };
  return <div ref={wrapperRef} className="library-pdf-page" data-pdf-page={pageNumber} style={style} aria-label={`PDF page ${pageNumber}`}>
    {nearViewport && <><canvas ref={canvasRef} aria-hidden="true"/><div ref={textLayerRef} className="library-pdf-text-layer textLayer" aria-label={`Text on page ${pageNumber}`}/></>}
  </div>;
}
