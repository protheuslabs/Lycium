import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import type { LibraryContentNode,LibraryEdition,LibraryPublication } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import { libraryRepository } from "./libraryRepository";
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
  DEFAULT_READING_PREFERENCES,
  findTocNodeForPdfPage,
  loadReadingPreferences,
  saveReadingPreferences,
  type NormalizedReadingPreferences,
} from "./libraryPreferences";
import { loadFavoritePublicationIds } from "./libraryPersonalStore";
import type { ReaderSidebarTab } from "./LibraryReaderSidebar";
import { listEditionAnnotations, type LibraryAnnotation } from "./libraryAnnotations";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { useLibrarySearch } from "./useLibrarySearch";
import { useLibraryReaderShortcuts } from "./useLibraryReaderShortcuts";

const allNodes = (nodes: LibraryContentNode[]): LibraryContentNode[] => nodes.flatMap(node => [node, ...allNodes(node.children ?? [])]);

export function savePosition(publicationId: string, sectionId: string, editionId?: string) {
  try { localStorage.setItem(`lycium-library-position-${publicationId}`, sectionId); } catch { /* Local reading history is optional. */ }
  const url = new URL(window.location.href);
  if (sectionId) { url.searchParams.set("book", publicationId); url.searchParams.set("section", sectionId); if (editionId) url.searchParams.set("edition", editionId); }
  else { url.searchParams.delete("book"); url.searchParams.delete("section"); url.searchParams.delete("edition"); }
  window.history.replaceState({}, "", url);
}

export type LibraryEmbedConfig = NonNullable<import("../Embedding/embedProtocol").EmbedConfig["libraryReference"]>;
type LibraryWorkspaceOptions = {
  embedConfig?: LibraryEmbedConfig;
  onProgress?: (state: unknown) => void;
  onComplete?: (result: unknown) => void;
};

export function useLibraryWorkspace({ embedConfig, onProgress, onComplete }: LibraryWorkspaceOptions) {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [publicationId, setPublicationId] = useState("");
  const [edition, setEdition] = useState<LibraryEdition | null>(null);
  const [catalogEditions, setCatalogEditions] = useState<Record<string, LibraryEdition[]>>({});
  const [readingHistory, setReadingHistory] = useState<Array<{ publication: LibraryPublication; edition: LibraryEdition; position: SavedLibraryPosition; progress: number }>>([]);
  const [toc, setToc] = useState<LibraryContentNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All subjects");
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

  const { query, setQuery, searchHits, searching, searchError, searchHasMore, setSearchAttempt, searchResultMode, setSearchResultMode, loadMoreSearch } = useLibrarySearch(edition, readerOpen);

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
        } else if (edition?.originalDocumentPath && (requestedMode === "original" || Number.isFinite(requestedPage) && requestedPage > 0 || !requestedMode)) {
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

  useLibraryReaderShortcuts({
    bookmarksOpen, boundedReadingNodes, handlePdfPageChange, isFullscreen, pdfPageNumber, prefsOpen,
    readerOpen, readingMode, readingPrefs, sectionId, setBookmarksOpen, setPrefsOpen,
    toggleFullscreen, readerSearchInputRef, updateReadingPrefs, openNode,
  });

  return {
    publication, edition, sectionId, publicationId, catalogEditions, loading, loadError, readerOpen,
    boundedReadingNodes, contentsOpen, isFullscreen, closeReader, setReadingMode, setContentsOpen,
    readerSearchInputRef, query, setQuery, readingMode, updateReadingPrefs, readingPrefs, prefsOpen,
    setPrefsOpen, setBookmarksOpen, bookmark, toggleBookmark, bookmarksOpen, bookmarks, linkCopied,
    copyShareLink, audioOpen, setAudioOpen, toggleFullscreen, sectionContent, selectedNode,
    navigateBookmark, handleRenameBookmark, handleRemoveBookmark, sectionLoading,
    sidebarTab, setSidebarTab, toc, continuousSectionExcerpt, expanded, setExpanded, openNode,
    pdfPageNumber, handlePdfPageChange, searchHits, searching, openSearchHit, annotations,
    setAnnotations, setSectionId, setPdfPageNumber, readingPaneRef, updateActiveExcerptSection,
    sectionContents, openSourcePage, copyCitation, citationCopied, searchError, searchHasMore,
    loadMoreSearch, publications, readingHistory, favoriteIds, setFavoriteIds, setReadingHistory,
    selectedSubject, setSelectedSubject, searchResultMode, setSearchResultMode, setSearchAttempt,
    openPublication, openSourcePassage, setPublicationId, setEdition, setToc, deepLinkAppliedRef,
  };
}
