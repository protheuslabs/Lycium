"use client";

import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import { ArrowLeft,ArrowRight,Bookmark,BookOpen,Check,ExternalLink,Link2,Maximize2,Minimize2,PanelLeftClose,PanelLeftOpen,Search,SlidersHorizontal,Type,Volume2 } from "lucide-react";
import type { LibraryContentNode,LibraryEdition,LibraryPublication } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import LibraryPdfViewer from "./LibraryPdfViewer";
import { libraryAssetUrl,libraryRepository } from "./libraryRepository";
import { loadLibraryCatalogManifest } from "./libraryCatalogManifest";
import { browserPathForRoute } from "../../utils/courseRouting";
import "./library.css";
import { ContentBlock,SearchSnippet } from "./LibraryWorkspaceContent";
import { BookCardSkeleton, Skeleton, SkeletonImage, SkeletonText } from "../Loading/Skeletons";
import { readSavedLibraryPosition, readingProgressPercent, type SavedLibraryPosition } from "./libraryReadingProgress";
import {
  isLocationBookmarked,
  listEditionBookmarks,
  removeEditionBookmark,
  renameEditionBookmark,
  toggleLocationBookmark,
  type LibraryBookmark,
} from "./libraryBookmarks";
import {
  columnWidthMaxCh,
  DEFAULT_READING_PREFERENCES,
  findTocNodeForPdfPage,
  loadReadingPreferences,
  saveReadingPreferences,
  type NormalizedReadingPreferences,
} from "./libraryPreferences";
import { LibraryBookmarksPanel } from "./LibraryBookmarksPanel";
import { LibraryCatalogView } from "./LibraryCatalogView";
import { loadFavoritePublicationIds, removeFromReadingHistory, toggleFavoritePublication } from "./libraryPersonalStore";
import { LibraryReaderSidebar, type ReaderSidebarTab } from "./LibraryReaderSidebar";
import { LibraryAudioPlayer } from "./LibraryAudioPlayer";
import { LibraryAnnotationsPanel } from "./LibraryAnnotationsPanel";
import { addEditionAnnotation, listEditionAnnotations, removeEditionAnnotation, updateEditionAnnotationNote, type LibraryAnnotation } from "./libraryAnnotations";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";


const allNodes = (nodes: LibraryContentNode[]): LibraryContentNode[] => nodes.flatMap(node => [node, ...allNodes(node.children ?? [])]);

function savePosition(publicationId: string, sectionId: string, editionId?: string) {
  try { localStorage.setItem(`lycium-library-position-${publicationId}`, sectionId); } catch { /* Local reading history is optional. */ }
  const url = new URL(window.location.href);
  if (sectionId) { url.searchParams.set("book", publicationId); url.searchParams.set("section", sectionId); if (editionId) url.searchParams.set("edition", editionId); }
  else { url.searchParams.delete("book"); url.searchParams.delete("section"); url.searchParams.delete("edition"); }
  window.history.replaceState({}, "", url);
}

export type LibraryEmbedConfig = NonNullable<import("../Embedding/embedProtocol").EmbedConfig["libraryReference"]>;
export default function LibraryWorkspace({ embedConfig, onProgress, onComplete }: { embedConfig?: LibraryEmbedConfig; onProgress?: (state: unknown) => void; onComplete?: (result?: unknown) => void } = {}) {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [publicationId, setPublicationId] = useState("");
  const [edition, setEdition] = useState<LibraryEdition | null>(null);
  const [catalogEditions, setCatalogEditions] = useState<Record<string, LibraryEdition[]>>({});
  const [readingHistory, setReadingHistory] = useState<Array<{ publication: LibraryPublication; edition: LibraryEdition; position: SavedLibraryPosition; progress: number }>>([]);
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
  const [readingPrefs, setReadingPrefs] = useState<NormalizedReadingPreferences>(DEFAULT_READING_PREFERENCES);
  const [bookmarks, setBookmarks] = useState<LibraryBookmark[]>([]);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [sidebarTab, setSidebarTab] = useState<ReaderSidebarTab>("contents");
  const [audioOpen, setAudioOpen] = useState(false);
  const [annotations, setAnnotations] = useState<LibraryAnnotation[]>([]);
  const readerSearchInputRef = useRef<HTMLInputElement | null>(null);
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
    const requestedQuery = new URLSearchParams(window.location.search).get("q");
    if (requestedQuery) setQuery(requestedQuery);
  }, []);

  useEffect(() => {
    if (!readerOpen || !publication || !edition) return;
    const compactViewport = window.matchMedia("(max-width: 640px)").matches;
    const key = `lycium-library-reader:v1:${publication.id}:${edition.id}:${compactViewport ? "compact" : "wide"}`;
    try {
      const saved = localStorage.getItem(key);
      const preferences = saved ? JSON.parse(saved) as { contentsOpen?: unknown } : null;
      if (typeof preferences?.contentsOpen === "boolean") setContentsOpen(preferences.contentsOpen);
      else if (compactViewport) setContentsOpen(false);
    } catch {
      if (compactViewport) setContentsOpen(false);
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
    const loadCatalog = async () => {
      try {
        let items: LibraryPublication[];
        let loadedEditions: Record<string, LibraryEdition[]>;
        try {
          items = await libraryRepository.listPublications();
          loadedEditions = await libraryRepository.listEditionsForPublications(items.map(item => item.id));
        } catch {
          const manifest = await loadLibraryCatalogManifest();
          items = manifest.publications;
          loadedEditions = manifest.editionsByPublication;
        }
        if (!live) return;
        setPublications(items);
        setCatalogEditions(loadedEditions);
        const requested = embedConfig?.publicationId ?? params.get("book");
        setPublicationId(items.some(item => item.id === requested) ? requested! : items[0]?.id ?? "");
        setLoadError("");
      } catch (error) {
        if (live) setLoadError(error instanceof Error ? error.message : "Library catalog could not be loaded.");
      } finally {
        if (live) setLoading(false);
      }
    };
    void loadCatalog();
    return () => { live = false; };
  }, [embedConfig]);

  useEffect(() => {
    if (!publications.length || !Object.keys(catalogEditions).length) return;
    const history = publications.flatMap(book => (catalogEditions[book.id] ?? []).flatMap(bookEdition => {
      let position: SavedLibraryPosition | null = null;
      try {
        position = readSavedLibraryPosition(localStorage.getItem(`lycium-library-position:v1:${book.id}:${bookEdition.id}`));
        if (!position) {
          const legacy = localStorage.getItem(`lycium-library-position-${book.id}`);
          if (legacy && allNodes(bookEdition.content ?? []).some(node => node.id === legacy)) position = { sectionId: legacy };
        }
      } catch { /* The Library shelf stays available if browser storage is disabled. */ }
      if (!position) return [];
      const hasNode = allNodes(bookEdition.content ?? []).some(node => node.id === position!.sectionId);
      const isMetadataOnlyPdf = position!.sectionId === "__original_pdf__" && Boolean(resolveEditionDocumentSource(bookEdition));
      if (!hasNode && !isMetadataOnlyPdf) return [];
      const sections = allNodes(bookEdition.content ?? []).filter(node => Boolean(node.contentPath || node.blocks?.length));
      const progress = readingProgressPercent(position, sections.map(node => node.id), bookEdition.importReport.sourcePageCount);
      return [{ publication: book, edition: bookEdition, position, progress }];
    }));
    history.sort((a, b) => Date.parse(b.position.updatedAt ?? "1970-01-01T00:00:00.000Z") - Date.parse(a.position.updatedAt ?? "1970-01-01T00:00:00.000Z"));
    setReadingHistory(history.slice(0, 6));
  }, [catalogEditions, publications, readerOpen]);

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
      const requestedPage = Number(params.get("page"));
      const requestedMode = params.get("mode");
      if (requested && nodes.some(node => node.id === requested)) {
        if (params.get("edition") !== edition?.id) savePosition(publication.id, requested, edition?.id);
        const requestedNode = nodes.find(node => node.id === requested);
        if (sectionId !== requested) setSectionId(requested);
        if (requestedMode === "normalized") {
          setReadingMode("normalized");
        } else if (edition && resolveEditionDocumentSource(edition) && (requestedMode === "original" || Number.isFinite(requestedPage) && requestedPage > 0 || !requestedMode)) {
          setReadingMode("original");
          setPdfPageNumber(Number.isFinite(requestedPage) && requestedPage > 0 ? Math.floor(requestedPage) : requestedNode?.sourcePage ?? 1);
        }
        deepLinkAppliedRef.current = true;
        return;
      }
      if (Number.isFinite(requestedPage) && requestedPage > 0 && edition?.originalDocumentPath) {
        const matchedNode = findTocNodeForPdfPage(nodes, Math.floor(requestedPage)) ?? nodes[0];
        if (matchedNode) setSectionId(matchedNode.id);
        setReadingMode("original");
        setPdfPageNumber(Math.floor(requestedPage));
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
    if (!sectionId || sectionId === "__original_pdf__") { setSectionContent(null); return; }
    let live = true;
    setSectionLoading(true);
    libraryRepository.getSection(sectionId).then(content => { if (live) setSectionContent(content); }).catch(error => { if (live) setLoadError(error instanceof Error ? error.message : "Section content could not be loaded."); }).finally(() => { if (live) setSectionLoading(false); });
    return () => { live = false; };
  }, [sectionId]);

  useEffect(() => {
    if (!continuousSectionExcerpt || !readerOpen || readingMode !== "normalized") { setSectionContents(current => Object.keys(current).length ? {} : current); return; }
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
    const loaded = loadReadingPreferences();
    setReadingPrefs(loaded);
    setFontScale(loaded.fontScale);
    setFavoriteIds(loadFavoritePublicationIds());
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!publication || !edition) { setBookmarks([]); setAnnotations([]); return; }
    setBookmarks(listEditionBookmarks(publication.id, edition.id, (id) => nodes.find(n => n.id === id)?.title));
    setAnnotations(listEditionAnnotations(publication.id, edition.id));
  }, [publication?.id, edition?.id, nodes]);

  const bookmark = Boolean(isLocationBookmarked(bookmarks, readingMode, sectionId, pdfPageNumber));

  useEffect(() => {
    if (!readerOpen || !publication || !edition) return;
    try {
      localStorage.setItem(`lycium-library-position:v1:${publication.id}:${edition.id}`, JSON.stringify({ sectionId, pageNumber: pdfPageNumber, readingMode, fontScale, updatedAt: new Date().toISOString() }));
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
    const clamped = Math.max(start, Math.min(end, page));
    setPdfPageNumber(clamped);
    const matchedNode = findTocNodeForPdfPage(nodes, clamped);
    if (matchedNode && matchedNode.id !== sectionId) {
      setSectionId(matchedNode.id);
    }
  }, [edition?.importReport.sourcePageCount, embedConfig?.endPdfPage, embedConfig?.mode, embedConfig?.startPdfPage, nodes, sectionId]);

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
    const resolvedSource = resolveEditionDocumentSource(bookEdition);
    if (!target && !resolvedSource) return;
    setPublicationId(book.id);
    setEdition(bookEdition);
    setToc(content);
    setExpanded(content.filter(item => item.kind === "chapter").map(item => item.id));
    const section = target ? (target.kind === "chapter" ? target.children?.find(item => item.contentPath || item.blocks?.length) ?? target : target) : null;
    const nextSectionId = section?.id ?? "__original_pdf__";
    setSectionId(nextSectionId);
    setFocusAnchor("");
    setReadingMode(resolvedSource && !hasNormalizedContent(bookEdition) ? "original" : restoredMode);
    setPdfPageNumber(resolvedSource ? restoredPage : section?.sourcePage ?? 1);
    savePosition(book.id, nextSectionId, bookEdition.id);
  };
  const closeReader = () => { setSectionId(""); setSectionContent(null); setReadingMode("normalized"); if (publication) savePosition(publication.id, ""); };
  const toggleBookmark = () => {
    if (!publication || !edition) return;
    const result = toggleLocationBookmark(publication.id, edition.id, {
      mode: readingMode,
      sectionId,
      pageNumber: readingMode === "original" ? pdfPageNumber : undefined,
      sectionTitle: selectedNode?.title,
    });
    setBookmarks(result.bookmarks);
  };
  const navigateBookmark = (bm: LibraryBookmark) => {
    deepLinkAppliedRef.current = true;
    setSectionId(bm.sectionId);
    setFocusAnchor("");
    if (bm.mode === "original" && edition?.originalDocumentPath) {
      setReadingMode("original");
      setPdfPageNumber(bm.pageNumber ?? 1);
    } else {
      setReadingMode("normalized");
    }
    if (publication && edition) savePosition(publication.id, bm.sectionId, edition.id);
  };
  const handleRenameBookmark = (bookmarkId: string, title: string) => {
    if (!publication || !edition) return;
    setBookmarks(renameEditionBookmark(publication.id, edition.id, bookmarkId, title));
  };
  const handleRemoveBookmark = (bookmarkId: string) => {
    if (!publication || !edition) return;
    setBookmarks(removeEditionBookmark(publication.id, edition.id, bookmarkId));
  };
  const updateReadingPrefs = (patch: Partial<NormalizedReadingPreferences>) => {
    setReadingPrefs(current => {
      const next = { ...current, ...patch };
      saveReadingPreferences(next);
      if (typeof patch.fontScale === "number") setFontScale(patch.fontScale);
      return next;
    });
  };
  const copyShareLink = async () => {
    if (!publication || !edition) return;
    const url = new URL(window.location.href);
    url.searchParams.set("book", publication.id);
    url.searchParams.set("edition", edition.id);
    if (sectionId) url.searchParams.set("section", sectionId);
    url.searchParams.set("mode", readingMode);
    if (readingMode === "original") url.searchParams.set("page", String(pdfPageNumber));
    else url.searchParams.delete("page");
    try {
      await navigator.clipboard.writeText(url.toString());
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      setLinkCopied(false);
    }
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else {
        setIsFullscreen(value => !value);
      }
    } catch {
      setIsFullscreen(value => !value);
    }
  };
  const copyCitation = async (passage?: LibrarySearchHit["passage"]) => {
    if (!publication || !edition || !selectedNode) return;
    const citedPage = passage?.sourcePage ?? selectedNode.sourcePage;
    const page = citedPage ? ` PDF p. ${citedPage}` : "";
    const citation = `${publication.authors.join(", ")}. ${publication.title}: ${publication.subtitle ?? ""}. ${publication.publisher}, ${edition.publishedAt ?? edition.version}. ${selectedNode.title}${page}. ${publication.license.attribution} ${passage?.sourceUrl ?? selectedNode.sourceUrl ?? publication.sourceUrl}`;
    try { await navigator.clipboard.writeText(citation); setCitationCopied(true); window.setTimeout(() => setCitationCopied(false), 1800); } catch { setCitationCopied(false); }
  };

  useEffect(() => {
    if (!readerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        if (event.key === "Escape") target.blur();
        return;
      }
      if (event.key === "Escape") {
        if (bookmarksOpen) setBookmarksOpen(false);
        else if (prefsOpen) setPrefsOpen(false);
        else if (isFullscreen) void toggleFullscreen();
        return;
      }
      if (event.key === "/") {
        event.preventDefault();
        readerSearchInputRef.current?.focus();
        return;
      }
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (readingMode === "normalized") {
        if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          updateReadingPrefs({ fontScale: Math.min(1.5, Number((readingPrefs.fontScale + 0.1).toFixed(2))) });
        } else if (event.key === "-") {
          event.preventDefault();
          updateReadingPrefs({ fontScale: Math.max(0.85, Number((readingPrefs.fontScale - 0.1).toFixed(2))) });
        } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
          const idx = boundedReadingNodes.findIndex(n => n.id === sectionId);
          if (idx > 0) openNode(boundedReadingNodes[idx - 1]!);
        } else if (event.key === "ArrowRight" || event.key === "PageDown") {
          const idx = boundedReadingNodes.findIndex(n => n.id === sectionId);
          if (idx >= 0 && idx < boundedReadingNodes.length - 1) openNode(boundedReadingNodes[idx + 1]!);
        }
      } else if (readingMode === "original") {
        if (event.key === "ArrowLeft" || event.key === "PageUp") {
          event.preventDefault();
          handlePdfPageChange(pdfPageNumber - 1);
        } else if (event.key === "ArrowRight" || event.key === "PageDown") {
          event.preventDefault();
          handlePdfPageChange(pdfPageNumber + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bookmarksOpen, boundedReadingNodes, handlePdfPageChange, isFullscreen, pdfPageNumber, prefsOpen, readerOpen, readingMode, readingPrefs.fontScale, sectionId]);

  if (loading) return <main id="main-content" className="library-catalog" aria-busy="true"><div className="library-catalog-inner"><header className="library-catalog-heading"><div><Skeleton height="2rem" width="14rem"/><Skeleton className="library-heading-description-skeleton" height=".9rem" width="24rem"/></div></header><Skeleton className="library-search" height="3.25rem"/><div className="library-subject-skeletons"><Skeleton height="2rem" width="6rem"/><Skeleton height="2rem" width="7rem"/><Skeleton height="2rem" width="5rem"/></div><div className="library-section-heading"><Skeleton height="1.3rem" width="15rem"/></div><div className="library-book-grid" aria-label="Loading books">{Array.from({length:4},(_,index)=><BookCardSkeleton key={index}/>)}</div><span className="sr-only" role="status">Loading library</span></div></main>;
  if (loadError) return <main id="main-content" className="library-catalog"><div className="library-catalog-inner"><header className="library-catalog-heading"><div><span className="library-eyebrow">LYCIUM LIBRARY</span><h1>Library</h1><p>Read trusted, locally stored textbooks and learning resources.</p></div></header><div className="library-empty" role="alert"><BookOpen size={24}/><strong>Library data could not be loaded</strong><span>{loadError}</span><button onClick={() => window.location.reload()}>Retry</button></div></div></main>;
  if (publicationId && !catalogEditions[publicationId]) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>Loading locally stored book</strong><span>Opening the edition from Lycium storage…</span></div></main>;
  if (!publication || !edition) return <main id="main-content" className="library-catalog"><div className="library-empty"><BookOpen size={24}/><strong>No books are available yet</strong><span>Lycium has no imported publications in the local catalog.</span></div></main>;

  if (readerOpen) {
    const currentIndex = boundedReadingNodes.findIndex(node => node.id === sectionId);
    const previous = boundedReadingNodes[currentIndex - 1];
    const next = boundedReadingNodes[currentIndex + 1];
    return <main id="main-content" className={`library-reader ${contentsOpen ? "has-toc" : "toc-collapsed"} ${isFullscreen ? "is-fullscreen" : ""}`}>
      <header className="library-reader-bar">
        <button className="library-back-button" onClick={closeReader}><ArrowLeft size={16}/> Library</button>
        <strong>{publication.title}</strong>
        {embedConfig && <a className="library-open-full" href={`${browserPathForRoute("/library")}?book=${encodeURIComponent(publication.id)}${edition ? `&edition=${encodeURIComponent(edition.id)}` : ""}`} target="_blank" rel="noreferrer">Open full publication <ExternalLink size={13}/></a>}
        {edition.originalDocumentPath && hasNormalizedContent(edition) && <div className="library-reader-mode" role="group" aria-label="Reading mode"><button aria-pressed={readingMode === "normalized"} onClick={() => setReadingMode("normalized")}>Text</button><button aria-pressed={readingMode === "original"} onClick={() => setReadingMode("original")}>Original PDF</button></div>}
        <div className="library-reader-actions">
          <button aria-label={contentsOpen ? "Hide table of contents" : "Show table of contents"} title={contentsOpen ? "Hide table of contents" : "Show table of contents"} onClick={() => setContentsOpen(value => !value)}>{contentsOpen ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}</button>
          <label className="library-search-small"><Search size={15}/><input ref={readerSearchInputRef} aria-label="Search this book" placeholder="Search this book (/)" value={query} onChange={event => setQuery(event.target.value)}/></label>
          {readingMode === "normalized" && <>
            <button aria-label="Decrease text size" title="Decrease text size (-)" onClick={() => updateReadingPrefs({ fontScale: Math.max(.85, Number((readingPrefs.fontScale - .1).toFixed(2))) })}><Type size={15}/><span>−</span></button>
            <button aria-label="Increase text size" title="Increase text size (+)" onClick={() => updateReadingPrefs({ fontScale: Math.min(1.5, Number((readingPrefs.fontScale + .1).toFixed(2))) })}><Type size={18}/><span>+</span></button>
            <button aria-label="Reading preferences" title="Reading preferences" aria-expanded={prefsOpen} onClick={() => { setPrefsOpen(v => !v); setBookmarksOpen(false); }}><SlidersHorizontal size={15}/></button>
          </>}
          <button aria-label={bookmark ? "Remove bookmark" : "Bookmark this location"} title={bookmark ? "Remove bookmark" : "Bookmark this location"} aria-pressed={bookmark} onClick={toggleBookmark}><Bookmark size={16} fill={bookmark ? "currentColor" : "none"}/></button>
          <button aria-label="Manage bookmarks" title="Manage bookmarks" aria-expanded={bookmarksOpen} onClick={() => { setBookmarksOpen(v => !v); setPrefsOpen(false); }}><span>{bookmarks.length}</span></button>
          <button aria-label={linkCopied ? "Link copied" : "Copy direct link"} title={linkCopied ? "Link copied" : "Copy direct link"} onClick={() => void copyShareLink()}>{linkCopied ? <Check size={15}/> : <Link2 size={15}/>}</button>
          <button aria-label="Read aloud" title="Read aloud" aria-pressed={audioOpen} onClick={() => setAudioOpen(v => !v)}><Volume2 size={15}/></button>
          <button aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen reading"} title={isFullscreen ? "Exit fullscreen (f)" : "Fullscreen reading (f)"} aria-pressed={isFullscreen} onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}</button>
        </div>
      </header>
      {audioOpen && <LibraryAudioPlayer section={sectionContent ?? selectedNode} onClose={() => setAudioOpen(false)} />}
      {bookmarksOpen && (
        <LibraryBookmarksPanel
          bookmarks={bookmarks}
          onNavigate={(bm) => { navigateBookmark(bm); setBookmarksOpen(false); }}
          onRename={handleRenameBookmark}
          onRemove={handleRemoveBookmark}
          onClose={() => setBookmarksOpen(false)}
        />
      )}
      {prefsOpen && readingMode === "normalized" && (
        <div className="library-prefs-popover" role="region" aria-label="Reading preferences">
          <div className="library-pref-row">
            <span>Line spacing</span>
            <div className="library-pref-options">
              {([1.45, 1.65, 1.85] as const).map(lh => (
                <button key={lh} type="button" aria-pressed={readingPrefs.lineHeight === lh} onClick={() => updateReadingPrefs({ lineHeight: lh })}>{lh === 1.45 ? "Compact" : lh === 1.65 ? "Default" : "Relaxed"}</button>
              ))}
            </div>
          </div>
          <div className="library-pref-row">
            <span>Column width</span>
            <div className="library-pref-options">
              {(["narrow", "medium", "wide"] as const).map(cw => (
                <button key={cw} type="button" aria-pressed={readingPrefs.columnWidth === cw} onClick={() => updateReadingPrefs({ columnWidth: cw })}>{cw[0]!.toUpperCase() + cw.slice(1)}</button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="library-reader-body" aria-busy={sectionLoading}>
        {contentsOpen && (
          <LibraryReaderSidebar
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
            toc={toc}
            boundedReadingNodes={boundedReadingNodes}
            continuousSectionExcerpt={continuousSectionExcerpt}
            expanded={expanded}
            onToggleExpand={(chapterId) => setExpanded(items => items.includes(chapterId) ? items.filter(item => item !== chapterId) : [...items, chapterId])}
            sectionId={sectionId}
            onOpenNode={openNode}
            hasOriginalPdf={Boolean(edition.originalDocumentPath && resolveEditionDocumentSource(edition)?.kind !== "federated")}
            originalPdfSource={resolveEditionDocumentSource(edition)?.url}
            totalPages={edition.importReport.sourcePageCount ?? 1}
            currentPage={pdfPageNumber}
            onSelectPage={handlePdfPageChange}
            bookmarks={bookmarks}
            onNavigateBookmark={navigateBookmark}
            onRenameBookmark={handleRenameBookmark}
            onRemoveBookmark={handleRemoveBookmark}
            query={query}
            searchHits={searchHits}
            searching={searching}
            onOpenSearchHit={openSearchHit}
            notesSlot={
              <LibraryAnnotationsPanel
                annotations={annotations}
                currentSectionId={sectionId}
                currentPageNumber={readingMode === "original" ? pdfPageNumber : selectedNode?.sourcePage}
                publicationTitle={publication.title}
                onAdd={(input) => setAnnotations(addEditionAnnotation(publication.id, edition.id, input))}
                onUpdateNote={(id, note) => setAnnotations(updateEditionAnnotationNote(publication.id, edition.id, id, note))}
                onRemove={(id) => setAnnotations(removeEditionAnnotation(publication.id, edition.id, id))}
                onNavigate={(ann) => {
                  setSectionId(ann.sectionId);
                  if (ann.pageNumber && edition.originalDocumentPath) {
                    setReadingMode("original");
                    setPdfPageNumber(ann.pageNumber);
                  }
                }}
              />
            }
          />
        )}
        {sectionLoading && sectionId !== "__original_pdf__" ? <article className="library-reading-pane library-reading-skeleton" aria-label="Loading reading section"><Skeleton height=".8rem" width="22%"/><Skeleton height="2rem" width="70%"/><SkeletonText lines={7}/><SkeletonImage ratio="16 / 8"/><span className="sr-only" role="status">Loading section</span></article> : readingMode === "original" && resolveEditionDocumentSource(edition)?.kind === "federated" ? <article className="library-reading-pane library-federated-document"><div className="library-content-column"><div className="library-reading-kicker">EXTERNAL DOCUMENT · {publication.subjects.join(" / ")}</div><h1>{publication.title}</h1><p className="library-reader-meta">This edition is hosted by {resolveEditionDocumentSource(edition)?.provider}. The provider does not permit embedded reading, so the document opens directly at its source.</p><a className="library-source-page-link" href={`${resolveEditionDocumentSource(edition)!.url.split("#", 1)[0]}#page=${pdfPageNumber}`} target="_blank" rel="noreferrer">Open PDF at page {pdfPageNumber} <ExternalLink size={15}/></a><div className="library-attribution"><span>Source and license</span><p>{publication.license.attribution}</p><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name}</a><p><a href={edition.sourceUrl} target="_blank" rel="noreferrer">Open the publisher record <ExternalLink size={14}/></a></p></div></div></article> : readingMode === "original" && resolveEditionDocumentSource(edition) ? <LibraryPdfViewer key={edition.id} source={resolveEditionDocumentSource(edition)!.url} pageNumber={pdfPageNumber} onPageChange={handlePdfPageChange} startPage={embedConfig?.mode === "excerpt" ? embedConfig.startPdfPage : undefined} endPage={embedConfig?.mode === "excerpt" ? embedConfig.endPdfPage : undefined} preferenceKey={`lycium-library-pdf-view:v1:${publication.id}:${edition.id}`} label={publication.title} disableRange={resolveEditionDocumentSource(edition)?.disableRange}/> : continuousSectionExcerpt ? <article ref={readingPaneRef} className="library-reading-pane library-assigned-excerpt" onScroll={updateActiveExcerptSection} style={{ "--library-reading-scale": readingPrefs.fontScale, "--library-reading-line-height": readingPrefs.lineHeight, "--library-reading-max-width": columnWidthMaxCh(readingPrefs.columnWidth) } as React.CSSProperties}>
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
          </div></article> : <article ref={readingPaneRef} className="library-reading-pane" style={{ "--library-reading-scale": readingPrefs.fontScale, "--library-reading-line-height": readingPrefs.lineHeight, "--library-reading-max-width": columnWidthMaxCh(readingPrefs.columnWidth) } as React.CSSProperties}>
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

  return (
    <LibraryCatalogView
      publications={publications}
      catalogEditions={catalogEditions}
      readingHistory={readingHistory}
      favoriteIds={favoriteIds}
      onToggleFavorite={(pubId) => setFavoriteIds(toggleFavoritePublication(pubId))}
      onRemoveHistory={(pubId, edId) => {
        removeFromReadingHistory(pubId, edId);
        setReadingHistory(current => current.filter(item => !(item.publication.id === pubId && item.edition.id === edId)));
      }}
      query={query}
      onQueryChange={setQuery}
      selectedSubject={selectedSubject}
      onSelectSubject={setSelectedSubject}
      searchHits={searchHits}
      searching={searching}
      searchError={searchError}
      searchHasMore={searchHasMore}
      searchResultMode={searchResultMode}
      onSearchResultModeChange={setSearchResultMode}
      onRetrySearch={() => setSearchAttempt(value => value + 1)}
      onLoadMoreSearch={loadMoreSearch}
      onOpenPublication={openPublication}
      onOpenSearchHit={openSearchHit}
      onOpenSourcePassage={openSourcePassage}
      onOpenBookmark={(book, bookEdition, bm) => {
        setPublicationId(book.id);
        setEdition(bookEdition);
        setToc(bookEdition.content ?? []);
        setExpanded((bookEdition.content ?? []).filter(n => n.kind === "chapter").map(n => n.id));
        deepLinkAppliedRef.current = true;
        setSectionId(bm.sectionId);
        if (bm.mode === "original" && bookEdition.originalDocumentPath) {
          setReadingMode("original");
          setPdfPageNumber(bm.pageNumber ?? 1);
        } else {
          setReadingMode("normalized");
        }
        savePosition(book.id, bm.sectionId, bookEdition.id);
      }}
    />
  );
}
