"use client";

import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, BookOpen, Check, ChevronDown, ChevronRight, ExternalLink, PanelLeftClose, PanelLeftOpen, Search, Type } from "lucide-react";
import type { LibraryContentBlock, LibraryContentNode, LibraryEdition, LibraryPublication, LibraryStructuredListItem } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import LibraryPdfViewer from "./LibraryPdfViewer";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import { browserPathForRoute } from "../../utils/courseRouting";
import "./library.css";

const allNodes = (nodes: LibraryContentNode[]): LibraryContentNode[] => nodes.flatMap(node => [node, ...allNodes(node.children ?? [])]);

const inlineTags = new Set(["a", "abbr", "b", "br", "code", "em", "i", "math", "mfrac", "mi", "mn", "mo", "mrow", "msub", "msubsup", "msup", "msqrt", "mroot", "mtext", "mspace", "mover", "munder", "munderover", "mtable", "mtr", "mtd", "q", "s", "small", "span", "strong", "sub", "sup", "u", "var"]);
function renderImportedMarkup(markup: string) {
  if (typeof DOMParser === "undefined") return null;
  const documentFragment = new DOMParser().parseFromString(markup, "text/html").body;
  const render = (node: Node, key: number): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof Element)) return null;
    const tag = node.localName.toLowerCase();
    const children = Array.from(node.childNodes).map((child, index) => render(child, index));
    if (!inlineTags.has(tag)) return children;
    const props: Record<string, string> = {};
    if (tag === "a") {
      const href = node.getAttribute("href") ?? "";
      const scheme = new URL(href, window.location.href).protocol;
      if (href && !href.startsWith("//") && ["http:", "https:", "mailto:"].includes(scheme)) props.href = href;
    }
    if (tag === "math" && ["inline", "block"].includes(node.getAttribute("display") ?? "")) props.display = node.getAttribute("display")!;
    return createElement(tag, { ...props, key }, ...children);
  };
  return Array.from(documentFragment.childNodes).map((node, index) => render(node, index));
}

function savePosition(publicationId: string, sectionId: string, editionId?: string) {
  try { localStorage.setItem(`lycium-library-position-${publicationId}`, sectionId); } catch { /* Local reading history is optional. */ }
  const url = new URL(window.location.href);
  if (sectionId) { url.searchParams.set("book", publicationId); url.searchParams.set("section", sectionId); if (editionId) url.searchParams.set("edition", editionId); }
  else { url.searchParams.delete("book"); url.searchParams.delete("section"); url.searchParams.delete("edition"); }
  window.history.replaceState({}, "", url);
}

function ContentBlock({ block, assets }: { block: LibraryContentBlock; assets: LibraryEdition["assets"] }) {
  const id = { id: block.id };
  if (block.type === "heading") return <h2 {...id} className={`library-text-heading level-${block.level ?? 2}`}>{block.html ? renderImportedMarkup(block.html) : block.text}</h2>;
  if (block.type === "equation") return <div {...id} className="library-equation">{block.html ? renderImportedMarkup(block.html) : block.text}</div>;
  if (block.type === "list") {
    const List = block.ordered ? "ol" : "ul";
    const items = block.structuredItems ?? (block.items ?? []).map(text => ({ text }));
    const renderItems = (entries: LibraryStructuredListItem[]): React.ReactNode => entries.map((item, index) => <li key={index}>{item.text}{item.children?.length ? (item.childrenOrdered ? <ol>{renderItems(item.children)}</ol> : <ul>{renderItems(item.children)}</ul>) : null}</li>);
    return <List {...id} className="library-text-list">{renderItems(items)}</List>;
  }
  if (block.type === "learning-objectives") return <aside {...id} className="library-learning-objectives"><strong>Learning objectives</strong>{block.text && <p>{block.text}</p>}{Boolean(block.items?.length) && <ul>{block.items!.map((item, index) => <li key={index}>{item}</li>)}</ul>}</aside>;
  if (block.type === "table") return <div {...id} className="library-table-wrap">{block.caption && <strong>{block.caption}</strong>}{block.rows.length ? <table><thead><tr>{(block.headers ?? []).map((cell, index) => <th key={index}>{cell}</th>)}</tr></thead><tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table> : <p>{block.sourceText}</p>}{block.note && <small>{block.note}</small>}</div>;
  if (block.type === "figure") {
    const asset = assets.find(item => item.id === block.assetId);
    return <figure {...id} className="library-local-figure">{asset ? <img src={libraryAssetUrl(asset.path)} alt={asset.alt ?? block.caption ?? "Textbook figure"} loading="lazy"/> : <div className="library-figure-unavailable"><BookOpen size={20}/><span>Figure image is not included in this text edition.</span></div>}{block.caption && <figcaption>{block.caption}</figcaption>}{block.note && <small>{block.note}</small>}{(block.attribution ?? asset?.attribution) && <small>{block.attribution ?? asset?.attribution}</small>}</figure>;
  }
  if (block.type === "exercise") {
    const renderQuestions = (items: NonNullable<typeof block.questions>): React.ReactNode => items.map((item, index) => <li key={`${item.label}-${index}`}><span>{item.label}) {item.text}</span>{item.children?.length ? <ol className="library-exercise-subquestions">{renderQuestions(item.children)}</ol> : null}</li>);
    return <aside {...id} className="library-worked-example is-exercise"><strong>Exercise{block.label ? " " + block.label : ""}</strong>{block.text && <p>{block.text}</p>}{Boolean(block.questions?.length) && <ul className="library-exercise-questions">{renderQuestions(block.questions!)}</ul>}{block.note && <small>{block.note}</small>}</aside>;
  }
  if (block.type === "worked-example" || block.type === "solution") return <aside {...id} className={`library-worked-example is-${block.type}`}><strong>{block.type === "worked-example" ? "Worked example" : "Solution"}</strong><p>{block.text}</p></aside>;
  if (block.type === "generic" && block.note) return <aside {...id} className="library-asset-note"><strong>{block.text?.split(" ").slice(0, 2).join(" ")}</strong><span>{block.text}</span><small>{block.note}</small></aside>;
  return <p {...id} className={block.type === "generic" ? "library-generic-block" : "library-text-paragraph"}>{block.html ? renderImportedMarkup(block.html) : block.text}</p>;
}

function SearchSnippet({ hit }: { hit: LibrarySearchHit }) {
  const text = (hit.snippet ?? hit.passage.text).slice(0, 280);
  const parts = text.split(/(LYCIUM_HL_START[\s\S]*?LYCIUM_HL_END)/g);
  return <>{parts.map((part, index) => part.startsWith("LYCIUM_HL_START") && part.endsWith("LYCIUM_HL_END")
    ? <mark key={index}>{part.slice("LYCIUM_HL_START".length, -"LYCIUM_HL_END".length)}</mark>
    : <span key={index}>{part}</span>)}</>;
}

export type LibraryEmbedConfig = NonNullable<import("../Embedding/embedProtocol").EmbedConfig["libraryReference"]>;
export default function LibraryWorkspace({ embedConfig, onProgress, onComplete }: { embedConfig?: LibraryEmbedConfig; onProgress?: (state: unknown) => void; onComplete?: (result?: unknown) => void } = {}) {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [publicationId, setPublicationId] = useState("");
  const [edition, setEdition] = useState<LibraryEdition | null>(null);
  const [catalogEditions, setCatalogEditions] = useState<Record<string, LibraryEdition[]>>({});
  const [toc, setToc] = useState<LibraryContentNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All subjects");
  const [query, setQuery] = useState("");
  const [searchHits, setSearchHits] = useState<LibrarySearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [searchResultMode, setSearchResultMode] = useState<"all" | "publications" | "passages">("all");
  const [sectionId, setSectionId] = useState("");
  const [sectionContent, setSectionContent] = useState<LibraryContentNode | null>(null);
  const [sectionContents, setSectionContents] = useState<Record<string, LibraryContentNode>>({});
  const [sectionLoading, setSectionLoading] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [bookmark, setBookmark] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(true);
  const [sidebarPreferenceKey, setSidebarPreferenceKey] = useState("");
  const sidebarPreferenceLoadedKey = useRef("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [citationCopied, setCitationCopied] = useState(false);
  const [focusAnchor, setFocusAnchor] = useState("");
  const [readingMode, setReadingMode] = useState<"normalized" | "original">("normalized");
  const [pdfPageNumber, setPdfPageNumber] = useState(1);
  const readingPaneRef = useRef<HTMLElement | null>(null);
  const scrollDrivenSectionRef = useRef(false);
  const initialSearchParamsRef = useRef<URLSearchParams | null>(null);
  const readerCompletedRef = useRef(false);
  const deepLinkAppliedRef = useRef(false);
  const readerOpen = Boolean(sectionId);
  const publication = publications.find(item => item.id === publicationId) ?? null;
  const nodes = useMemo(() => allNodes(toc), [toc]);
  const selectedNode = nodes.find(node => node.id === sectionId) ?? null;
  const readingNodes = nodes.filter(node => Boolean(node.contentPath || node.blocks?.length));
  const boundedReadingNodes = useMemo(() => {
    if (embedConfig?.mode !== "excerpt") return readingNodes;
    const start = embedConfig.startSection ? readingNodes.findIndex(node => node.id === embedConfig.startSection) : 0;
    const end = embedConfig.endSection ? readingNodes.findIndex(node => node.id === embedConfig.endSection) : readingNodes.length - 1;
    if (start < 0 || end < 0 || end < start) return readingNodes;
    return readingNodes.slice(start, end + 1);
  }, [embedConfig?.endSection, embedConfig?.mode, embedConfig?.startSection, readingNodes]);
  const continuousSectionExcerpt = embedConfig?.mode === "excerpt" && Boolean(embedConfig.startSection && embedConfig.endSection);

  useEffect(() => {
    if (window.matchMedia("(max-width: 480px)").matches) setContentsOpen(false);
  }, []);

  useEffect(() => {
    if (!readerOpen || !publication || !edition) return;
    const key = `lycium-library-reader:v1:${publication.id}:${edition.id}`;
    try {
      const saved = localStorage.getItem(key);
      const preferences = saved ? JSON.parse(saved) as { contentsOpen?: unknown } : null;
      if (typeof preferences?.contentsOpen === "boolean") setContentsOpen(preferences.contentsOpen);
      else if (window.matchMedia("(max-width: 640px)").matches) setContentsOpen(false);
    } catch {
      if (window.matchMedia("(max-width: 640px)").matches) setContentsOpen(false);
    }
    sidebarPreferenceLoadedKey.current = key;
    setSidebarPreferenceKey(key);
  }, [readerOpen, publication?.id, edition?.id]);

  useEffect(() => {
    if (!sidebarPreferenceKey || sidebarPreferenceLoadedKey.current !== sidebarPreferenceKey) return;
    try { localStorage.setItem(sidebarPreferenceKey, JSON.stringify({ contentsOpen })); } catch { /* Reader preferences are optional. */ }
  }, [contentsOpen, sidebarPreferenceKey]);

  useEffect(() => {
    const params = initialSearchParamsRef.current ?? new URLSearchParams(window.location.search);
    if (embedConfig) {
      params.set("book", embedConfig.publicationId);
      if (embedConfig.editionId) params.set("edition", embedConfig.editionId);
      if (embedConfig.startSection) params.set("section", embedConfig.startSection);
      if (embedConfig.startPdfPage) params.set("startPdfPage", String(embedConfig.startPdfPage));
    }
    initialSearchParamsRef.current = params;
    let live = true;
    libraryRepository.listPublications().then(async items => {
      if (!live) return;
      setPublications(items);
      const loadedEditions = await libraryRepository.listEditionsForPublications(items.map(item => item.id));
      if (!live) return;
      setCatalogEditions(loadedEditions);
      const requested = embedConfig?.publicationId ?? params.get("book");
      setPublicationId(items.some(item => item.id === requested) ? requested! : items[0]?.id ?? "");
      setLoading(false);
    }).catch(error => { if (live) { setLoadError(error instanceof Error ? error.message : "Library catalog could not be loaded."); setLoading(false); } });
    return () => { live = false; };
  }, [embedConfig]);

  useEffect(() => {
    if (!publicationId || !catalogEditions[publicationId]) return;
    const editions = catalogEditions[publicationId];
    const params = initialSearchParamsRef.current ?? new URLSearchParams(window.location.search);
    const requestedEdition = params.get("edition");
    const requestedSection = params.get("section");
    const selected = editions.find(item => item.id === requestedEdition)
      ?? (requestedSection ? editions.find(item => allNodes(item.content ?? []).some(node => node.id === requestedSection)) : null)
      ?? editions[0] ?? null;
    if (!selected) { setEdition(null); setToc([]); return; }
    const contents = selected.content ?? [];
    setEdition(selected);
    setToc(contents);
    setExpanded(contents.filter(node => node.kind === "chapter").map(node => node.id));
    if (embedConfig?.startPdfPage) { setPdfPageNumber(embedConfig.startPdfPage); if (selected.originalDocumentPath) setReadingMode("original"); }
    if (embedConfig && !params.get("section")) {
      const first = allNodes(contents).find(node => Boolean(node.contentPath || node.blocks?.length));
      if (first) setSectionId(first.id);
      if (selected.originalDocumentPath) setReadingMode("original");
    }
  }, [embedConfig?.startPdfPage, publicationId, catalogEditions]);

  useEffect(() => {
    if (!query.trim()) { setSearchHits([]); setSearching(false); setSearchHasMore(false); setSearchError(""); return; }
    let live = true;
    setSearching(true);
    setSearchError("");
    const timer = window.setTimeout(() => {
      const limit = readerOpen && edition ? 16 : 32;
      const search = readerOpen && edition ? libraryRepository.searchPublication(edition.id, query, limit) : libraryRepository.searchLibrary(query, {}, limit);
      search.then(hits => { if (live) { setSearchHits(hits); setSearchHasMore(hits.length === limit); } }).catch(error => { if (live) { setSearchHits([]); setSearchHasMore(false); setSearchError(error instanceof Error ? error.message : "Search is temporarily unavailable. Please try again."); } }).finally(() => { if (live) setSearching(false); });
    }, 180);
    return () => { live = false; window.clearTimeout(timer); };
  }, [edition, query, readerOpen, searchAttempt]);

  const loadMoreSearch = async () => {
    if (!searchHasMore || searching || !query.trim()) return;
    const limit = readerOpen ? 16 : 32;
    setSearching(true);
    setSearchError("");
    try {
      const more = readerOpen && edition
        ? await libraryRepository.searchPublication(edition.id, query, limit, searchHits.length)
        : await libraryRepository.searchLibrary(query, { offset: searchHits.length }, limit);
      setSearchHits(current => [...current, ...more]);
      setSearchHasMore(more.length === limit);
    } catch {
      setSearchHasMore(false);
      setSearchError("More search results could not be loaded. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (!publication) return;
    if (deepLinkAppliedRef.current) return;
    const params = initialSearchParamsRef.current;
    if (params?.get("book") === publication.id) {
      const requested = params.get("section");
      if (requested && nodes.some(node => node.id === requested)) {
        if (params.get("edition") !== edition?.id) savePosition(publication.id, requested, edition?.id);
        const requestedNode = nodes.find(node => node.id === requested);
        if (sectionId !== requested) setSectionId(requested);
        if (edition?.originalDocumentPath) {
          setReadingMode("original");
          setPdfPageNumber(requestedNode?.sourcePage ?? 1);
        }
        deepLinkAppliedRef.current = true;
        return;
      }
      return;
    }
    deepLinkAppliedRef.current = true;
    if (readerOpen) return;
    try { const saved = localStorage.getItem(`lycium-library-position-${publication.id}`); if (saved && nodes.some(node => node.id === saved)) setSectionId(saved); } catch { /* Storage can be unavailable. */ }
  }, [nodes, publication, edition, readerOpen, sectionId]);

  useEffect(() => {
    if (!sectionId) { setSectionContent(null); return; }
    let live = true;
    setSectionLoading(true);
    libraryRepository.getSection(sectionId).then(content => { if (live) setSectionContent(content); }).catch(error => { if (live) setLoadError(error instanceof Error ? error.message : "Section content could not be loaded."); }).finally(() => { if (live) setSectionLoading(false); });
    return () => { live = false; };
  }, [sectionId]);

  useEffect(() => {
    if (!continuousSectionExcerpt || !readerOpen || readingMode !== "normalized") { setSectionContents({}); return; }
    let live = true;
    void Promise.all(boundedReadingNodes.map(async node => [node.id, await libraryRepository.getSection(node.id)] as const))
      .then(entries => { if (live) setSectionContents(Object.fromEntries(entries.filter((entry): entry is readonly [string, LibraryContentNode] => Boolean(entry[1])))); })
      .catch(error => { if (live) setLoadError(error instanceof Error ? error.message : "Assigned reading sections could not be loaded."); });
    return () => { live = false; };
  }, [boundedReadingNodes, continuousSectionExcerpt, readerOpen, readingMode]);

  useEffect(() => {
    if (!embedConfig || !readerOpen) return;
    const pageStart = Math.max(1, embedConfig.startPdfPage ?? 1), pageEnd = Math.max(pageStart, embedConfig.endPdfPage ?? edition?.importReport.sourcePageCount ?? pdfPageNumber);
    const progress = readingMode === "original"
      ? Math.max(0, Math.min(1, (pdfPageNumber - pageStart + 1) / Math.max(1, pageEnd - pageStart + 1)))
      : Math.max(0, Math.min(1, (boundedReadingNodes.findIndex(node => node.id === sectionId) + 1) / Math.max(1, boundedReadingNodes.length)));
    onProgress?.({ kind: "reading", publicationId: publicationId, editionId: edition?.id, sectionId, page: pdfPageNumber, progress });
    if (progress >= 1 && !readerCompletedRef.current) { readerCompletedRef.current = true; onComplete?.({ kind: "reading_viewed", publicationId, editionId: edition?.id, sectionId, page: pdfPageNumber }); }
    if (progress < 1) readerCompletedRef.current = false;
  }, [boundedReadingNodes, edition?.id, edition?.importReport.sourcePageCount, embedConfig, onComplete, onProgress, pdfPageNumber, publicationId, readerOpen, readingMode, sectionId]);

  useEffect(() => {
    if (!readerOpen || !publication) return;
    try { setBookmark(localStorage.getItem(`lycium-library-bookmark:v1:${publication.id}:${edition?.id}`) === sectionId || localStorage.getItem(`lycium-library-bookmark-${publication.id}`) === sectionId); } catch { setBookmark(false); }
  }, [readerOpen, sectionId, publication, edition?.id]);

  useEffect(() => {
    if (!readerOpen || !publication || !edition) return;
    try {
      localStorage.setItem(`lycium-library-position:v1:${publication.id}:${edition.id}`, JSON.stringify({ sectionId, pageNumber: pdfPageNumber, readingMode, fontScale }));
    } catch { /* Reading position is an optional convenience. */ }
  }, [edition, fontScale, pdfPageNumber, publication, readerOpen, readingMode, sectionId]);

  useEffect(() => {
    if (!readerOpen) return;
    const pane = readingPaneRef.current;
    if (!pane) return;
    if (scrollDrivenSectionRef.current) { scrollDrivenSectionRef.current = false; return; }
    if (!continuousSectionExcerpt) { pane.scrollTo({ top: 0, behavior: "auto" }); return; }
    const target = Array.from(pane.querySelectorAll<HTMLElement>("[data-library-section-id]")).find(node => node.dataset.librarySectionId === sectionId);
    if (target) pane.scrollTo({ top: pane.scrollTop + target.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12, behavior: "auto" });
  }, [continuousSectionExcerpt, sectionContents, sectionId, readerOpen]);

  const updateActiveExcerptSection = (event: React.UIEvent<HTMLElement>) => {
    const pane = event.currentTarget;
    const paneBounds = pane.getBoundingClientRect();
    const markerY = paneBounds.top + Math.min(36, paneBounds.height / 4);
    const sections = Array.from(pane.querySelectorAll<HTMLElement>("[data-library-section-id]"));
    const activeSection = sections.find(node => {
      const bounds = node.getBoundingClientRect();
      return bounds.top <= markerY && bounds.bottom > markerY;
    }) ?? sections.find(node => node.getBoundingClientRect().top > markerY);
    const visibleSectionId = activeSection?.dataset.librarySectionId;
    if (visibleSectionId && visibleSectionId !== sectionId) { scrollDrivenSectionRef.current = true; setSectionId(visibleSectionId); }
  };

  const handlePdfPageChange = useCallback((page: number) => {
    const start = embedConfig?.mode === "excerpt" ? embedConfig.startPdfPage ?? 1 : 1;
    const end = embedConfig?.mode === "excerpt" ? embedConfig.endPdfPage ?? edition?.importReport.sourcePageCount ?? Number.MAX_SAFE_INTEGER : edition?.importReport.sourcePageCount ?? Number.MAX_SAFE_INTEGER;
    setPdfPageNumber(Math.max(start, Math.min(end, page)));
  }, [edition?.importReport.sourcePageCount, embedConfig?.endPdfPage, embedConfig?.mode, embedConfig?.startPdfPage]);

  useEffect(() => {
    if (!focusAnchor || !sectionContent?.blocks?.some(block => block.id === focusAnchor)) return;
    document.getElementById(focusAnchor)?.scrollIntoView({ block: "center", behavior: "smooth" });
    setFocusAnchor("");
  }, [focusAnchor, sectionContent]);

  const openNode = (node: LibraryContentNode, anchor = "") => {
    const target = node.kind === "chapter" ? node.children?.find(child => child.contentPath || child.blocks?.length) ?? node.children?.[0] ?? node : node;
    if (embedConfig?.mode === "excerpt" && !boundedReadingNodes.some(item => item.id === target.id)) return;
    setSectionId(target.id);
    setFocusAnchor(anchor);
    if (edition?.originalDocumentPath) {
      setReadingMode("original");
      setPdfPageNumber(target.sourcePage ?? node.sourcePage ?? 1);
    }
    if (publication && edition) savePosition(publication.id, target.id, edition.id);
  };
  const openSearchHit = (hit: LibrarySearchHit) => {
    if (embedConfig?.mode === "excerpt" && !boundedReadingNodes.some(node => node.id === hit.node.id)) return;
    setPublicationId(hit.publication.id);
    setEdition(hit.edition);
    setToc(hit.edition.content);
    setExpanded(hit.edition.content.filter(node => node.kind === "chapter").map(node => node.id));
    setSectionId(hit.node.id);
    setFocusAnchor(hit.passage.stableAnchor);
    if (hit.edition.originalDocumentPath) {
      setReadingMode("original");
      setPdfPageNumber(hit.passage.sourcePage ?? hit.node.sourcePage ?? 1);
    }
    savePosition(hit.publication.id, hit.node.id, hit.edition.id);
  };
  const openSourcePassage = (hit: LibrarySearchHit) => {
    openSearchHit(hit);
    openSourcePage(hit.passage.sourcePage ?? 1);
    setReadingMode("original");
  };
  const openSourcePage = (pageNumber: number) => {
    const start = embedConfig?.mode === "excerpt" ? embedConfig.startPdfPage ?? 1 : 1;
    const end = embedConfig?.mode === "excerpt" ? embedConfig.endPdfPage ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
    setPdfPageNumber(Math.max(start, Math.min(end, pageNumber)));
    setReadingMode("original");
  };
  const openPublication = (book: LibraryPublication, bookEdition: LibraryEdition, node?: LibraryContentNode) => {
    const content = bookEdition.content ?? [];
    let target = node ?? allNodes(content).find(item => Boolean(item.contentPath || item.blocks?.length)) ?? content[0];
    let restoredPage = target?.sourcePage ?? 1;
    let restoredMode: "normalized" | "original" = bookEdition.originalDocumentPath ? "original" : "normalized";
    try {
      const saved = localStorage.getItem(`lycium-library-position:v1:${book.id}:${bookEdition.id}`);
      if (saved) {
        const position = JSON.parse(saved) as { sectionId?: unknown; pageNumber?: unknown; readingMode?: unknown; fontScale?: unknown };
        const savedNode = allNodes(content).find(item => item.id === position.sectionId);
        if (savedNode) target = savedNode;
        if (typeof position.pageNumber === "number" && Number.isFinite(position.pageNumber) && position.pageNumber > 0) restoredPage = Math.floor(position.pageNumber);
        if (position.readingMode === "normalized" || (position.readingMode === "original" && bookEdition.originalDocumentPath)) restoredMode = position.readingMode;
        if (typeof position.fontScale === "number" && Number.isFinite(position.fontScale)) setFontScale(Math.max(.85, Math.min(1.5, position.fontScale)));
      }
    } catch { /* Older or unavailable local reading state is ignored. */ }
    if (!target) return;
    setPublicationId(book.id);
    setEdition(bookEdition);
    setToc(content);
    setExpanded(content.filter(item => item.kind === "chapter").map(item => item.id));
    const section = target.kind === "chapter" ? target.children?.find(item => item.contentPath || item.blocks?.length) ?? target : target;
    setSectionId(section.id);
    setFocusAnchor("");
    setReadingMode(restoredMode);
    setPdfPageNumber(bookEdition.originalDocumentPath ? restoredPage : section.sourcePage ?? 1);
    savePosition(book.id, section.id, bookEdition.id);
  };
  const closeReader = () => { setSectionId(""); setSectionContent(null); setReadingMode("normalized"); if (publication) savePosition(publication.id, ""); };
  const toggleBookmark = () => {
    if (!publication) return;
    const next = !bookmark;
    setBookmark(next);
    try { const key = `lycium-library-bookmark:v1:${publication.id}:${edition?.id}`; if (next) localStorage.setItem(key, sectionId); else localStorage.removeItem(key); } catch { /* Storage is optional. */ }
  };
  const copyCitation = async (passage?: LibrarySearchHit["passage"]) => {
    if (!publication || !edition || !selectedNode) return;
    const citedPage = passage?.sourcePage ?? selectedNode.sourcePage;
    const page = citedPage ? ` PDF p. ${citedPage}` : "";
    const citation = `${publication.authors.join(", ")}. ${publication.title}: ${publication.subtitle ?? ""}. ${publication.publisher}, ${edition.publishedAt ?? edition.version}. ${selectedNode.title}${page}. ${publication.license.attribution} ${passage?.sourceUrl ?? selectedNode.sourceUrl ?? publication.sourceUrl}`;
    try { await navigator.clipboard.writeText(citation); setCitationCopied(true); window.setTimeout(() => setCitationCopied(false), 1800); } catch { setCitationCopied(false); }
  };

  if (loading) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>Loading Lycium Library</strong><span>Opening locally hosted catalog and edition data…</span></div></main>;
  if (loadError) return <main id="main-content" className="library-catalog"><div className="library-catalog-inner"><div className="library-empty" role="alert"><BookOpen size={24}/><strong>Library data could not be loaded</strong><span>{loadError}</span><button onClick={() => window.location.reload()}>Retry</button></div></div></main>;
  if (publicationId && !catalogEditions[publicationId]) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>Loading locally stored book</strong><span>Opening the edition from Lycium storage…</span></div></main>;
  if (!publication || !edition) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>No books are available yet</strong><span>Lycium has no imported publications in the local catalog.</span></div></main>;

  if (readerOpen) {
    const currentIndex = boundedReadingNodes.findIndex(node => node.id === sectionId);
    const previous = boundedReadingNodes[currentIndex - 1];
    const next = boundedReadingNodes[currentIndex + 1];
    return <main id="main-content" className={`library-reader ${contentsOpen ? "has-toc" : "toc-collapsed"}`}>
      <header className="library-reader-bar">
        <button className="library-back-button" onClick={closeReader}><ArrowLeft size={16}/> Library</button>
        <strong>{publication.title}</strong>
        {embedConfig && <a className="library-open-full" href={`${browserPathForRoute("/library")}?book=${encodeURIComponent(publication.id)}${edition ? `&edition=${encodeURIComponent(edition.id)}` : ""}`} target="_blank" rel="noreferrer">Open full publication <ExternalLink size={13}/></a>}
        {edition.originalDocumentPath && <div className="library-reader-mode" role="group" aria-label="Reading mode"><button aria-pressed={readingMode === "normalized"} onClick={() => setReadingMode("normalized")}>Text</button><button aria-pressed={readingMode === "original"} onClick={() => setReadingMode("original")}>Original PDF</button></div>}
        <div className="library-reader-actions">
          <button aria-label={contentsOpen ? "Hide table of contents" : "Show table of contents"} title={contentsOpen ? "Hide table of contents" : "Show table of contents"} onClick={() => setContentsOpen(value => !value)}>{contentsOpen ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}</button>
          <label className="library-search-small"><Search size={15}/><input aria-label="Search this book" placeholder="Search this book" value={query} onChange={event => setQuery(event.target.value)}/></label>
          {readingMode === "normalized" && <><button aria-label="Decrease text size" title="Decrease text size" onClick={() => setFontScale(value => Math.max(.85, value - .1))}><Type size={15}/><span>−</span></button><button aria-label="Increase text size" title="Increase text size" onClick={() => setFontScale(value => Math.min(1.5, value + .1))}><Type size={18}/><span>+</span></button></>}
          <button aria-label={bookmark ? "Remove bookmark" : "Bookmark this section"} title={bookmark ? "Remove bookmark" : "Bookmark this section"} aria-pressed={bookmark} onClick={toggleBookmark}><Bookmark size={16} fill={bookmark ? "currentColor" : "none"}/></button>
        </div>
      </header>
      <div className="library-reader-body">
        {contentsOpen && <aside className="library-toc" aria-label="Table of contents"><h2>Contents</h2>{continuousSectionExcerpt ? boundedReadingNodes.map(node => <button className={`library-toc-item is-child ${node.id === sectionId ? "is-active" : ""}`} key={node.id} onClick={() => openNode(node)}>{node.title}</button>) : toc.map(chapter => <div className="library-toc-group" key={chapter.id}><div className="library-toc-row"><button className="library-toc-expander" aria-label={`${expanded.includes(chapter.id) ? "Collapse" : "Expand"} ${chapter.title}`} onClick={() => setExpanded(items => items.includes(chapter.id) ? items.filter(item => item !== chapter.id) : [...items, chapter.id])}>{expanded.includes(chapter.id) ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}</button><button className={`library-toc-item is-chapter ${chapter.id === sectionId ? "is-active" : ""}`} onClick={() => openNode(chapter)}>{chapter.title}</button></div>{expanded.includes(chapter.id) && chapter.children?.map(child => <div className="library-toc-subgroup" key={child.id}><button className={`library-toc-item is-child ${child.id === sectionId ? "is-active" : ""}`} onClick={() => openNode(child)}><span className="library-toc-dot"/><span>{child.title}</span></button>{child.children?.map(subsection => <button className={`library-toc-item is-grandchild ${subsection.id === sectionId ? "is-active" : ""}`} key={subsection.id} onClick={() => openNode(subsection)}>{subsection.title}</button>)}</div>)}</div>)}</aside>}
        {readingMode === "original" && edition.originalDocumentPath ? <><div className="library-reading-progress" role="progressbar" aria-label="Assigned reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0, Math.min(1, (pdfPageNumber - (embedConfig?.startPdfPage ?? 1) + 1) / Math.max(1, (embedConfig?.endPdfPage ?? edition.importReport.sourcePageCount ?? pdfPageNumber) - (embedConfig?.startPdfPage ?? 1) + 1))) * 100)}><span style={{ width: `${Math.max(0, Math.min(100, (pdfPageNumber - (embedConfig?.startPdfPage ?? 1) + 1) / Math.max(1, (embedConfig?.endPdfPage ?? edition.importReport.sourcePageCount ?? pdfPageNumber) - (embedConfig?.startPdfPage ?? 1) + 1) * 100))}%` }}/></div><LibraryPdfViewer key={edition.id} source={libraryAssetUrl(edition.originalDocumentPath)} pageNumber={pdfPageNumber} onPageChange={handlePdfPageChange} startPage={embedConfig?.mode === "excerpt" ? embedConfig.startPdfPage : undefined} endPage={embedConfig?.mode === "excerpt" ? embedConfig.endPdfPage : undefined} preferenceKey={`lycium-library-pdf-view:v1:${publication.id}:${edition.id}`} label={publication.title}/></> : continuousSectionExcerpt ? <article ref={readingPaneRef} className="library-reading-pane library-assigned-excerpt" onScroll={updateActiveExcerptSection} style={{ "--library-reading-scale": fontScale } as React.CSSProperties}>
          <div className="library-content-column">
            {boundedReadingNodes.map(node => {
              const content = sectionContents[node.id];
              return <section className="library-assigned-section" data-library-section-id={node.id} key={node.id}>
                <div className="library-reading-kicker">{node.kind === "section" ? "SECTION" : node.kind?.toUpperCase()} · {publication.subjects.join(" / ")}</div>
                <h1>{node.title}</h1>
                <p className="library-reader-meta">{publication.publisher} · {edition.publishedAt ?? edition.version}</p>
                {!content && sectionLoading && <p role="status">Loading this section from Lycium…</p>}
                {content?.blocks?.map(block => <div className="library-content-block" key={block.id}><ContentBlock block={block} assets={edition.assets}/>{edition.originalDocumentPath && block.sourcePage && <button className="library-source-page-link" onClick={() => openSourcePage(block.sourcePage!)}>View original PDF · page {block.sourcePage}</button>}</div>)}
                {content && !content.blocks?.length && <p className="library-empty-section">This contents entry has no body text in the imported edition.</p>}
              </section>;
            })}
            <div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a>{edition.originalDocumentPath && <p><a href={libraryAssetUrl(edition.originalDocumentPath)} target="_blank" rel="noreferrer">View original PDF stored by Lycium <ExternalLink size={14}/></a></p>}<a href={selectedNode?.sourceUrl ?? publication.sourceUrl} target="_blank" rel="noreferrer">Original source record <ExternalLink size={14}/></a></div>
            <div className="library-reader-footer"><button disabled={!previous} onClick={() => previous && openNode(previous)}><ArrowLeft size={15}/> Previous section</button><button onClick={() => void copyCitation()}>{citationCopied ? <Check size={15}/> : null}{citationCopied ? "Citation copied" : "Copy citation"}</button><button disabled={!next} onClick={() => next && openNode(next)}>Next section <ArrowRight size={15}/></button></div>
          </div>
        </article> : <article ref={readingPaneRef} className="library-reading-pane" style={{ "--library-reading-scale": fontScale } as React.CSSProperties}>
          <div className="library-content-column">
            <div className="library-reading-kicker">{selectedNode?.kind === "section" ? "SECTION" : selectedNode?.kind?.toUpperCase()} · {publication.subjects.join(" / ")}</div>
            <h1>{selectedNode?.title}</h1>
            <p className="library-reader-meta">{publication.publisher} · {edition.publishedAt ?? edition.version}</p>
            {sectionLoading && <p role="status">Loading this section from Lycium…</p>}
            {sectionContent?.blocks?.map(block => <div className="library-content-block" key={block.id}><ContentBlock block={block} assets={edition.assets}/>{edition.originalDocumentPath && block.sourcePage && <button className="library-source-page-link" onClick={() => openSourcePage(block.sourcePage!)}>View original PDF · page {block.sourcePage}</button>}</div>)}
            {!sectionLoading && !sectionContent?.blocks?.length && <p className="library-empty-section">This contents entry has no body text in the imported edition.</p>}
            <div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a>{edition.originalDocumentPath && <p><a href={libraryAssetUrl(edition.originalDocumentPath)} target="_blank" rel="noreferrer">View original PDF stored by Lycium <ExternalLink size={14}/></a></p>}<p className="library-license-exception">Figure images and other assets with unverified or noncommercial terms are not included in this edition.</p><a href={selectedNode?.sourceUrl ?? publication.sourceUrl} target="_blank" rel="noreferrer">Original source record <ExternalLink size={14}/></a></div>
            <div className="library-reader-footer"><button disabled={!previous} onClick={() => previous && openNode(previous)}><ArrowLeft size={15}/> Previous section</button><button onClick={() => void copyCitation()}>{citationCopied ? <Check size={15}/> : null}{citationCopied ? "Citation copied" : "Copy citation"}</button><button disabled={!next} onClick={() => next && openNode(next)}>Next section <ArrowRight size={15}/></button></div>
          </div>
        </article>}
      </div>
      {query && <div className="library-search-results" role="status"><strong>{searching ? "Searching this locally stored book…" : `${searchHits.length} passage matches`}</strong>{searchError && <span className="library-search-error">{searchError}</span>}{searchHits.map(hit => <div className="library-search-result" key={hit.passage.id}><button onClick={() => { openNode(hit.node, hit.passage.stableAnchor); setQuery(""); }}><span>{hit.node.title}{hit.passage.sourcePage ? ` · PDF p. ${hit.passage.sourcePage}` : ""}</span><small><SearchSnippet hit={hit}/></small></button>{edition.originalDocumentPath && hit.passage.sourcePage && <button className="library-search-pdf-link" onClick={() => { openSourcePage(hit.passage.sourcePage!); setQuery(""); }}>PDF p. {hit.passage.sourcePage}</button>}</div>)}{!searching && !searchError && !searchHits.length && <span>No matching text in this book.</span>}{searchHasMore && <button onClick={loadMoreSearch} disabled={searching}>{searching ? "Loading…" : "Show more results"}</button>}</div>}
    </main>;
  }

  const normalizedQuery = query.trim().toLowerCase();
  const subjects = ["All subjects", ...new Set(publications.flatMap(item => item.subjects))];
  const searchPublicationIds = new Set(searchHits.map(hit => hit.publication.id));
  const filteredPublications = publications.filter(item => {
    const subjectMatch = selectedSubject === "All subjects" || item.subjects.includes(selectedSubject);
    const metadataMatch = `${item.title} ${item.subtitle ?? ""} ${item.authors.join(" ")} ${item.publisher} ${item.subjects.join(" ")} ${(item.tags ?? []).join(" ")}`.toLowerCase().includes(normalizedQuery);
    return subjectMatch && (!normalizedQuery || metadataMatch || searchPublicationIds.has(item.id));
  });
  return <main id="main-content" className="library-catalog">
    <div className="library-catalog-inner">
      <header className="library-catalog-heading"><div><span className="library-eyebrow">LYCIUM LIBRARY</span><h1>Library</h1><p>Read trusted, locally stored textbooks and learning resources.</p></div></header>
      <label className="library-search"><Search size={19}/><input type="search" aria-label="Search books, topics, authors, and subjects" placeholder="Search books, topics, authors, and subjects…" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <div className="library-subject-filters" aria-label="Filter by subject">{subjects.map(subject => <button key={subject} aria-pressed={selectedSubject === subject} onClick={() => setSelectedSubject(subject)}>{subject}</button>)}</div>
      {normalizedQuery && <section className="library-search-results" aria-label="Search results">
        <div className="library-search-results-heading"><div><span className="library-eyebrow">SEARCH</span><h2>Results for “{query.trim()}”</h2></div><div className="library-search-result-tabs" role="group" aria-label="Search result type">{(["all", "publications", "passages"] as const).map(mode => <button key={mode} aria-pressed={searchResultMode === mode} onClick={() => setSearchResultMode(mode)}>{mode === "all" ? "All results" : mode[0]!.toUpperCase() + mode.slice(1)}</button>)}</div></div>
        {searching && <p role="status">Searching Lycium Library…</p>}
        {searchError && <div className="library-search-failure" role="alert"><div><strong>Library search couldn’t complete.</strong><p>{searchError}</p></div><button onClick={() => setSearchAttempt(value => value + 1)}>Try again</button></div>}
        {!searching && !searchError && searchResultMode !== "passages" && filteredPublications.length > 0 && <div className="library-search-publication-results">{filteredPublications.map(book => <button key={book.id} onClick={() => { const bookEdition = catalogEditions[book.id]?.[0]; const start = bookEdition && (allNodes(bookEdition.content).find(node => node.kind === "chapter") ?? bookEdition.content[0]); if (bookEdition && start) openPublication(book, bookEdition, start); setQuery(""); }}><BookOpen size={17}/><span><strong>{book.title}</strong><small>{book.publisher} · {book.subjects.join(", ")}</small></span><ArrowRight size={15}/></button>)}</div>}
        {!searching && !searchError && searchResultMode !== "publications" && searchHits.map(hit => <div className="library-search-result" key={hit.passage.id}><button onClick={() => { openSearchHit(hit); setQuery(""); }}><span>{hit.publication.title} · {hit.edition.version} · {hit.node.title}{hit.passage.sourcePage ? ` · PDF p. ${hit.passage.sourcePage}` : ""}</span><small><SearchSnippet hit={hit}/></small></button>{hit.edition.originalDocumentPath && hit.passage.sourcePage && <button className="library-search-pdf-link" onClick={() => { openSourcePassage(hit); setQuery(""); }}>Open original PDF at page {hit.passage.sourcePage}</button>}</div>)}
        {!searching && !searchError && !searchHits.length && !filteredPublications.length && <p className="library-search-no-results">No publication or passage matches. Try another term or subject.</p>}
        {searchHasMore && searchResultMode !== "publications" && <button className="library-search-more" onClick={loadMoreSearch} disabled={searching}>{searching ? "Loading…" : "Show more passage results"}</button>}
      </section>}
      <section aria-labelledby="library-results-heading"><div className="library-section-heading"><h2 id="library-results-heading">{selectedSubject === "All subjects" ? "Open textbooks and resources" : `${selectedSubject} books`}</h2><span>{filteredPublications.length} {filteredPublications.length === 1 ? "title" : "titles"}</span></div>
        {searchResultMode === "passages" && normalizedQuery ? <div className="library-empty"><Search size={22}/><strong>Showing passage matches</strong><span>Choose All results to see matching publications.</span></div> : filteredPublications.length ? <div className={`library-book-grid ${filteredPublications.length === 1 ? "is-single" : filteredPublications.length === 2 ? "is-double" : ""}`}>{filteredPublications.map(book => {
          const bookEdition = catalogEditions[book.id]?.[0];
          if (!bookEdition) return null;
          const startNode = allNodes(bookEdition.content).find(node => node.kind === "chapter") ?? bookEdition.content[0];
          const cover = book.coverAssetId ? bookEdition.assets.find(asset => asset.id === book.coverAssetId) : undefined;
          const authorLine = book.authors.length > 2 ? `${book.authors.slice(0, 2).join(", ")} et al.` : book.authors.join(", ");
          const subject = book.subjects[0] ?? "Lycium Library";
          const coverTone = /chemistry/i.test(subject) ? "tone-chemistry" : /education|library science/i.test(subject) ? "tone-education" : /mathematics/i.test(subject) ? "tone-mathematics" : "tone-reference";
          const publicationFormat = bookEdition.originalDocumentPath ? "Original PDF" : "Structured digital edition";
          return <article className="library-book-card" key={book.id}>
            <button className="library-book-open" onClick={() => openPublication(book, bookEdition, startNode)} aria-label={`Open ${book.title}, by ${authorLine || "author not listed"} · ${publicationFormat}`}>
              <div className="library-book-model">
                <span className="library-book-pages" aria-hidden="true"/>
                <div className={`library-book-cover ${cover ? "has-cover-image" : `is-fallback ${coverTone}`}`}>
                  {cover ? <img src={libraryAssetUrl(cover.path)} alt="" loading="lazy"/> : <><span className="library-cover-subject">{subject}</span><span className="library-cover-rings" aria-hidden="true"><i/><i/><i/></span><strong className="library-cover-title">{book.title}</strong><small>{book.publisher}</small></>}
                </div>
              </div>
              <div className="library-book-info"><strong>{book.title}</strong><span>{authorLine || "Author not listed"}</span></div>
            </button>
          </article>;
        })}</div> : <div className="library-empty"><BookOpen size={24}/><strong>No matching books</strong><span>Try a different search or subject.</span></div>}
      </section>
      <footer className="library-catalog-footer"><span>Text and search indexes are stored and served by Lycium. Source links are retained for attribution and provenance.</span><a href="https://creativecommons.org/licenses/" target="_blank" rel="noreferrer">About open licenses <ExternalLink size={13}/></a></footer>
    </div>
  </main>;
}
