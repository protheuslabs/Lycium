"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, ListTree, Maximize2, Minimize2, Minus, Plus, Search, X } from "lucide-react";
import { searchPdfDocument } from "./libraryPdfSearch";
import { resolveLibraryPdfOutline, type LibraryPdfOutlineEntry } from "./libraryPdfOutline";
import { getVirtualThumbnailRows } from "./libraryPdfThumbnailRange";
import searchStyles from "./libraryPdfSearch.module.css";

type PdfDocument = import("pdfjs-dist").PDFDocumentProxy;
type PdfLoadingTask = import("pdfjs-dist").PDFDocumentLoadingTask;
type PdfPage = import("pdfjs-dist").PDFPageProxy;
type PdfTextLayer = { render(): Promise<void>; cancel(): void };
type PdfDisplayModule = { TextLayer: new(options: { textContentSource: unknown; container: HTMLDivElement; viewport: unknown }) => PdfTextLayer };
type FitMode = "width" | "page" | "custom";

export default function LibraryPdfViewer({ source, pageNumber, onPageChange, label, startPage, endPage, preferenceKey, disableRange = false }: { source: string; pageNumber: number; onPageChange: (page: number) => void; label: string; startPage?: number; endPage?: number; preferenceKey?: string; disableRange?: boolean }) {
  const [document, setDocument] = useState<PdfDocument | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [outline, setOutline] = useState<LibraryPdfOutlineEntry[]>([]);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [thumbnailsOpen, setThumbnailsOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [fitMode, setFitMode] = useState<FitMode>("width");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<number[]>([]);
  const [searchMatchIndex, setSearchMatchIndex] = useState(-1);
  const [searchStatus, setSearchStatus] = useState("");
  const [searchProgress, setSearchProgress] = useState<{ completed: number; total: number } | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [estimatedRatio, setEstimatedRatio] = useState(8.5 / 11);
  const firstPage = Math.max(1, Math.floor(startPage ?? 1));
  const lastPage = Math.min(pageCount || Number.MAX_SAFE_INTEGER, Math.max(firstPage, Math.floor(endPage ?? pageCount ?? Number.MAX_SAFE_INTEGER)));
  const frameRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HTMLElement | null>(null);
  const fitScaleRef = useRef(1);
  const activePageRef = useRef(0);
  const lastRequestedPageRef = useRef(0);
  const loadedPreferenceKey = useRef("");
  const searchRequestIdRef = useRef(0);
  const handlePageError = useCallback((message: string) => setError(message), []);

  useEffect(() => {
    const syncFullscreenState = () => setIsFullscreen(window.document.fullscreenElement === viewerRef.current);
    window.document.addEventListener("fullscreenchange", syncFullscreenState);
    return () => window.document.removeEventListener("fullscreenchange", syncFullscreenState);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    try {
      if (window.document.fullscreenElement === viewer) await window.document.exitFullscreen();
      else if (viewer.requestFullscreen) await viewer.requestFullscreen();
      else setError("Fullscreen reading is not supported by this browser.");
    } catch {
      setError("Fullscreen reading could not be opened. Check your browser permissions and try again.");
    }
  }, []);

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
    setBusy(true);
    setError("");
    setDocument(null);
    void import("pdfjs-dist/build/pdf.mjs").then(pdfjs => {
      if (!live) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      loadingTask = pdfjs.getDocument({ url: source, rangeChunkSize: 65536, disableAutoFetch: true, disableStream: true, disableRange });
      return loadingTask.promise.then(pdf => {
        if (!live) return;
        setDocument(pdf);
        setPageCount(pdf.numPages);
        setBusy(false);
      });
    }).catch(reason => { if (live) { setError(reason instanceof Error ? reason.message : "The original PDF could not be opened."); setBusy(false); } });
    return () => { live = false; void loadingTask?.destroy(); };
  }, [disableRange, source]);

  useEffect(() => {
    if (!document) { setOutline([]); setOutlineOpen(false); return; }
    let live = true;
    void resolveLibraryPdfOutline(document, pageCount).then(items => {
      if (live) setOutline(items);
    }).catch(() => {
      if (live) setOutline([]);
    });
    return () => { live = false; };
  }, [document, pageCount]);

  const goToPage = useCallback((requestedPage: number) => {
    const target = Math.max(firstPage, Math.min(lastPage, Math.floor(requestedPage) || firstPage));
    activePageRef.current = target;
    lastRequestedPageRef.current = target;
    onPageChange(target);
    const frame = frameRef.current;
    const page = frame?.querySelector<HTMLElement>(`[data-pdf-page="${target}"]`);
    if (frame && page) {
      const frameTop = frame.getBoundingClientRect().top;
      frame.scrollTo({ top: frame.scrollTop + page.getBoundingClientRect().top - frameTop - 12, behavior: "auto" });
    }
  }, [firstPage, lastPage, onPageChange]);

  useEffect(() => {
    if (busy || !document) return;
    if (!lastRequestedPageRef.current) {
      goToPage(pageNumber);
      return;
    }
    if (pageNumber !== activePageRef.current) goToPage(pageNumber);
  }, [busy, document, goToPage, pageNumber]);

  const updateVisiblePage = useCallback(() => {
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
  }, [firstPage, lastPage, onPageChange]);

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

  const runPdfSearch = async () => {
    if (!document || !searchQuery.trim()) return;
    const requestId = ++searchRequestIdRef.current;
    setSearchMatches([]);
    setSearchMatchIndex(-1);
    setSearchProgress({ completed: 0, total: Math.max(0, lastPage - firstPage + 1) });
    setSearchStatus("Searching this document…");
    try {
      const matches = await searchPdfDocument(document, searchQuery, {
        firstPage,
        lastPage,
        isCancelled: () => requestId !== searchRequestIdRef.current,
        onProgress: (completed, total) => {
          if (completed === total || completed % 20 === 0) setSearchProgress({ completed, total });
        },
      });
      if (matches === null || requestId !== searchRequestIdRef.current) return;
      setSearchMatches(matches);
      setSearchMatchIndex(matches.length ? 0 : -1);
      setSearchStatus(matches.length ? "" : "No matches in this document.");
      if (matches.length) goToPage(matches[0]!);
    } catch (reason) {
      if (requestId !== searchRequestIdRef.current) return;
      setSearchStatus(reason instanceof Error ? `Search failed: ${reason.message}` : "Search failed while reading this document.");
    } finally {
      if (requestId === searchRequestIdRef.current) setSearchProgress(null);
    }
  };

  const stepSearchMatch = (delta: number) => {
    if (!searchMatches.length) return;
    const nextIndex = (searchMatchIndex + delta + searchMatches.length) % searchMatches.length;
    setSearchMatchIndex(nextIndex);
    goToPage(searchMatches[nextIndex]!);
  };

  useEffect(() => {
    searchRequestIdRef.current += 1;
    setSearchMatches([]);
    setSearchMatchIndex(-1);
    setSearchStatus("");
    setSearchProgress(null);
  }, [source]);

  return <section ref={viewerRef} className="library-pdf-viewer" aria-label={"Original PDF: " + label}>
    <div className="library-pdf-toolbar">
      <span>{label}</span>
      <div className="library-pdf-controls">
        {outline.length > 0 && <button aria-label="Toggle PDF table of contents" aria-expanded={outlineOpen} onClick={() => setOutlineOpen(value => !value)}><ListTree size={16}/></button>}
        <button aria-label="Toggle PDF page thumbnails" title="Page thumbnails" aria-expanded={thumbnailsOpen} onClick={() => setThumbnailsOpen(value => !value)}><LayoutGrid size={16}/></button>
        <button aria-label="Previous PDF page" disabled={pageNumber <= firstPage} onClick={() => goToPage(pageNumber - 1)}><ArrowLeft size={16}/></button>
        <label><span className="visually-hidden">PDF page number</span><input aria-label="PDF page number" type="number" min={firstPage} max={lastPage === Number.MAX_SAFE_INTEGER ? pageCount || undefined : lastPage} value={pageNumber} onChange={event => goToPage(Number(event.target.value) || firstPage)}/><span> / {pageCount || "…"}</span></label>
        <button aria-label="Next PDF page" disabled={pageNumber >= lastPage} onClick={() => goToPage(pageNumber + 1)}><ArrowRight size={16}/></button>
        <span className="library-pdf-separator"/>
        <label className="library-pdf-fit"><span className="visually-hidden">PDF sizing</span><select aria-label="PDF sizing" value={fitMode === "custom" && scale === 1 ? "actual" : fitMode} onChange={event => changeFit(event.target.value)}><option value="width">Fit width</option><option value="page">Fit page</option><option value="actual">Actual size</option><option value="custom">Custom zoom</option></select></label>
        <button aria-label="Zoom out original PDF" onClick={() => zoom(1 / 1.15)}><Minus size={15}/></button>
        {fitMode === "custom" && <span aria-label="PDF zoom percentage">{Math.round(scale * 100)}%</span>}
        <button aria-label="Zoom in original PDF" onClick={() => zoom(1.15)}><Plus size={15}/></button>
        <button aria-label={isFullscreen ? "Exit fullscreen PDF reader" : "Open PDF reader fullscreen"} aria-pressed={isFullscreen} title={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}</button>
      </div>
    </div>
    <form className={searchStyles.searchRow} role="search" aria-label="Search within original PDF" onSubmit={event => { event.preventDefault(); void runPdfSearch(); }}>
      <Search size={16} aria-hidden="true" />
      <input
        className={searchStyles.searchInput}
        type="search"
        aria-label="Find in this PDF"
        placeholder="Find in this PDF"
        value={searchQuery}
        onChange={event => {
          searchRequestIdRef.current += 1;
          setSearchQuery(event.target.value);
          setSearchMatches([]);
          setSearchMatchIndex(-1);
          setSearchStatus("");
        }}
      />
      <button className={searchStyles.searchButton} type="submit" disabled={!document || busy || !searchQuery.trim()}>Find</button>
      <button className={searchStyles.stepButton} type="button" aria-label="Previous matching page" disabled={!searchMatches.length} onClick={() => stepSearchMatch(-1)}><ChevronLeft size={16} /></button>
      <button className={searchStyles.stepButton} type="button" aria-label="Next matching page" disabled={!searchMatches.length} onClick={() => stepSearchMatch(1)}><ChevronRight size={16} /></button>
      <span className={searchStyles.searchStatus} role="status">
        {searchProgress ? `Searching ${searchProgress.completed} of ${searchProgress.total} pages…` : searchMatches.length ? `${searchMatchIndex + 1} of ${searchMatches.length} matching pages` : searchStatus}
      </span>
    </form>
    {outlineOpen && <aside className={searchStyles.outlinePanel} aria-label="PDF table of contents">
      <div className={searchStyles.outlineHeader}><strong>Contents</strong><button type="button" aria-label="Close table of contents" onClick={() => setOutlineOpen(false)}><X size={15}/></button></div>
      {outline.length ? <nav aria-label="Document sections"><PdfOutlineList entries={outline} onSelect={page => { goToPage(page); setOutlineOpen(false); }}/></nav> : <p>No document outline is available.</p>}
    </aside>}
    {thumbnailsOpen && document && <aside className={searchStyles.thumbnailPanel} aria-label="PDF page thumbnails">
      <div className={searchStyles.outlineHeader}><strong>Pages</strong><button type="button" aria-label="Close page thumbnails" onClick={() => setThumbnailsOpen(false)}><X size={15}/></button></div>
      <PdfThumbnailGrid
        document={document}
        firstPage={firstPage}
        lastPage={lastPage}
        currentPage={pageNumber}
        onSelect={page => { goToPage(page); setThumbnailsOpen(false); }}
      />
    </aside>}
    {error ? (
      <div className="library-pdf-error" role="alert">
        <p>{error}</p>
        {/^https?:\/\//i.test(source) && (
          <a href={source} target="_blank" rel="noreferrer">
            Open document directly on external host
          </a>
        )}
      </div>
    ) : busy ? (
      <p role="status" className="library-pdf-loading">Loading original document…</p>
    ) : null}
    <div className="library-pdf-frame" ref={frameRef} aria-label="Scrollable original document pages">
      {document && !busy && <div className="library-pdf-page-list" style={{ "--pdf-page-ratio": estimatedRatio } as React.CSSProperties}>
        {Array.from({ length: Math.max(0, lastPage - firstPage + 1) }, (_, index) => firstPage + index).map(number => <PdfPageView key={`${source}:${number}`} document={document} pageNumber={number} containerWidth={containerWidth} containerHeight={containerHeight} fitMode={fitMode} scale={scale} searchQuery={searchQuery} onError={handlePageError}/>) }
      </div>}
    </div>
  </section>;
}

function PdfOutlineList({ entries, depth = 0, onSelect }: { entries: LibraryPdfOutlineEntry[]; depth?: number; onSelect: (page: number) => void }) {
  return <ul className={searchStyles.outlineList}>
    {entries.map((entry, index) => <li key={`${entry.title}:${entry.page ?? "unlinked"}:${index}`}>
      <button type="button" disabled={entry.page == null} style={{ "--outline-depth": depth } as React.CSSProperties} onClick={() => entry.page != null && onSelect(entry.page)}>
        <span>{entry.title}</span>{entry.page != null && <small>{entry.page}</small>}
      </button>
      {entry.children.length > 0 && <PdfOutlineList entries={entry.children} depth={depth + 1} onSelect={onSelect}/>}
    </li>)}
  </ul>;
}

const THUMBNAIL_ROW_HEIGHT = 260;
const THUMBNAIL_OVERSCAN_ROWS = 3;

function PdfThumbnailGrid({ document, firstPage, lastPage, currentPage, onSelect }: { document: PdfDocument; firstPage: number; lastPage: number; currentPage: number; onSelect: (page: number) => void }) {
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(420);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const count = Math.max(0, lastPage - firstPage + 1);
  const rowCount = Math.ceil(count / 2);
  const range = getVirtualThumbnailRows(rowCount, scrollTop, viewportHeight, THUMBNAIL_ROW_HEIGHT, THUMBNAIL_OVERSCAN_ROWS);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => setViewportHeight(entries[0]?.contentRect.height ?? 420));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div ref={scrollRef} className={searchStyles.thumbnailScroll} aria-label="Scroll through PDF pages" onScroll={event => setScrollTop(event.currentTarget.scrollTop)}>
    <div className={searchStyles.thumbnailCanvas} style={{ height: rowCount * THUMBNAIL_ROW_HEIGHT }}>
      {Array.from({ length: Math.max(0, range.endRow - range.startRow) }, (_, index) => range.startRow + index).map(row => (
        <div className={searchStyles.thumbnailRow} key={row} style={{ top: row * THUMBNAIL_ROW_HEIGHT }}>
          {[0, 1].map(column => {
            const pageNumber = firstPage + row * 2 + column;
            if (pageNumber > lastPage) return null;
            return <PdfPageThumbnail key={pageNumber} document={document} pageNumber={pageNumber} active={pageNumber === currentPage} scrollRoot={scrollRef.current} onSelect={onSelect} />;
          })}
        </div>
      ))}
    </div>
  </div>;
}

function PdfPageThumbnail({ document, pageNumber, active, scrollRoot, onSelect }: { document: PdfDocument; pageNumber: number; active: boolean; scrollRoot: HTMLDivElement | null; onSelect: (page: number) => void }) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = buttonRef.current;
    if (!element || typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { root: scrollRoot, rootMargin: "140px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [scrollRoot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!visible || !canvas) return;
    let live = true;
    let renderTask: { cancel(): void; promise: Promise<unknown> } | null = null;
    void document.getPage(pageNumber).then(page => {
      if (!live || !canvasRef.current) return;
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(.2, 112 / base.width);
      const viewport = page.getViewport({ scale });
      const target = canvasRef.current;
      if (!target) return;
      target.width = Math.max(1, Math.floor(viewport.width));
      target.height = Math.max(1, Math.floor(viewport.height));
      const context = target.getContext("2d");
      if (!context) { setFailed(true); return; }
      renderTask = page.render({ canvas: target, canvasContext: context, viewport });
      return renderTask.promise;
    }).catch(() => { if (live) setFailed(true); });
    return () => {
      live = false;
      try { renderTask?.cancel(); } catch { /* A completed thumbnail needs no cancellation. */ }
    };
  }, [document, pageNumber, visible]);

  return <button ref={buttonRef} type="button" className={`${searchStyles.thumbnailButton} ${active ? searchStyles.thumbnailActive : ""}`} aria-label={`Go to PDF page ${pageNumber}`} aria-current={active ? "page" : undefined} onClick={() => onSelect(pageNumber)}>
    <span className={searchStyles.thumbnailPreview}>{visible && !failed ? <canvas ref={canvasRef} aria-hidden="true"/> : <span>{failed ? "Preview unavailable" : "Loading page…"}</span>}</span>
    <small>Page {pageNumber}</small>
  </button>;
}

function PdfPageView({ document, pageNumber, containerWidth, containerHeight, fitMode, scale, searchQuery, onError }: { document: PdfDocument; pageNumber: number; containerWidth: number; containerHeight: number; fitMode: FitMode; scale: number; searchQuery: string; onError: (message: string) => void }) {
  const [nearViewport, setNearViewport] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [textReady, setTextReady] = useState(false);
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
      setTextReady(false);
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
      if (live) setTextReady(true);
    }).catch(reason => { if (live && (reason as { name?: string })?.name !== "RenderingCancelledException") onError(reason instanceof Error ? reason.message : `PDF page ${pageNumber} could not be rendered.`); });
    return () => { live = false; renderTask?.cancel(); textLayer?.cancel(); };
  }, [containerHeight, containerWidth, document, fitMode, nearViewport, onError, pageNumber, scale]);

  useEffect(() => {
    const textContainer = textLayerRef.current;
    if (!textReady || !textContainer) return;
    const needle = searchQuery.trim().toLocaleLowerCase();
    textContainer.querySelectorAll<HTMLElement>("span").forEach(span => {
      span.classList.toggle("library-pdf-search-hit", Boolean(needle && span.textContent?.toLocaleLowerCase().includes(needle)));
    });
  }, [searchQuery, textReady]);

  const style = size ? { width: size.width, height: size.height } : { aspectRatio: "var(--pdf-page-ratio)", width: "min(100%, 850px)" };
  return <div ref={wrapperRef} className="library-pdf-page" data-pdf-page={pageNumber} style={style} aria-label={`PDF page ${pageNumber}`}>
    {nearViewport && <><canvas ref={canvasRef} aria-hidden="true"/><div ref={textLayerRef} className={`${searchStyles.highlightLayer} library-pdf-text-layer textLayer`} aria-label={`Text on page ${pageNumber}`}/></>}
  </div>;
}
