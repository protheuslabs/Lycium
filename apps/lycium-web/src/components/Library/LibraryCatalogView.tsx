"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bookmark, BookOpen, ChevronDown, ExternalLink, Heart, Info, LayoutGrid, List, Search, Trash2 } from "lucide-react";
import type { LibraryContentNode, LibraryEdition, LibraryPublication } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import { libraryAssetUrl } from "./libraryRepository";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { SearchSnippet } from "./LibraryWorkspaceContent";
import type { SavedLibraryPosition } from "./libraryReadingProgress";
import { listEditionBookmarks, type LibraryBookmark } from "./libraryBookmarks";
import { LibraryBookInfoModal } from "./LibraryBookInfoModal";
import { LibrarySearchCoverFallback } from "./LibrarySearchCoverFallback";
import { LibraryCoverImage } from "./LibraryCoverImage";
import { LibraryPublicationActions } from "./LibraryPublicationActions";
import { preferredLibraryEdition, publicationCoverAsset } from "./libraryEditionOptions";
import { librarySubjectCategories, librarySubjectCategory } from "./librarySubjectTaxonomy";
import { matchesCatalogFacets, type CatalogFacetKey, type CatalogFacets } from "./libraryCatalogFacets";
import { selectCatalogPublications } from "./libraryCatalogSelection";
import { readCatalogUrl, writeCatalogUrl } from "./libraryCatalogUrl";
import styles from "./LibraryCatalogView.module.css";

export type CatalogReadingHistoryItem = {
  publication: LibraryPublication;
  edition: LibraryEdition;
  position: SavedLibraryPosition;
  progress: number;
};

type CatalogTab = "discover" | "my-library" | "bookmarks";
type CatalogViewMode = "grid" | "list";
type CatalogSort = "title" | "author" | "published" | "recent";
const CATALOG_PAGE_SIZE = 48;
const emptyFacets: CatalogFacets = { publicationType: "", academicLevel: "", language: "", publisher: "", author: "", license: "", format: "", year: "", availability: "" };
const facetLabels: Record<CatalogFacetKey, string> = { publicationType: "Publication type", academicLevel: "Academic level", language: "Language", publisher: "Publisher", author: "Author or editor", license: "License", format: "Format", year: "Publication year", availability: "Reading availability" };

export function LibraryCatalogView({
  publications,
  catalogEditions,
  readingHistory,
  favoriteIds,
  onToggleFavorite,
  onRemoveHistory,
  query,
  onQueryChange,
  selectedSubject,
  onSelectSubject,
  searchHits,
  searching,
  searchError,
  searchHasMore,
  searchResultMode,
  onSearchResultModeChange,
  onRetrySearch,
  onLoadMoreSearch,
  onOpenPublication,
  onOpenSearchHit,
  onSearchScopeChange,
  onOpenSourcePassage,
  onOpenBookmark,
}: {
  publications: LibraryPublication[];
  catalogEditions: Record<string, LibraryEdition[]>;
  readingHistory: CatalogReadingHistoryItem[];
  favoriteIds: string[];
  onToggleFavorite: (publicationId: string) => void;
  onRemoveHistory: (publicationId: string, editionId: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
  searchHits: LibrarySearchHit[];
  searching: boolean;
  searchError: string;
  searchHasMore: boolean;
  searchResultMode: "all" | "publications" | "passages";
  onSearchResultModeChange: (mode: "all" | "publications" | "passages") => void;
  onRetrySearch: () => void;
  onLoadMoreSearch: () => void;
  onOpenPublication: (book: LibraryPublication, edition: LibraryEdition, node?: LibraryContentNode) => void;
  onOpenSearchHit: (hit: LibrarySearchHit) => void;
  onSearchScopeChange: (ids: string[] | null) => void;
  onOpenSourcePassage: (hit: LibrarySearchHit) => void;
  onOpenBookmark: (book: LibraryPublication, edition: LibraryEdition, bookmark: LibraryBookmark) => void;
}) {
  const [activeTab, setActiveTab] = useState<CatalogTab>("discover");
  const [personalView, setPersonalView] = useState<"all" | "saved" | "recent">("all");
  const filterDetailsRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const details = filterDetailsRef.current;
    if (!details) return;
    const dismiss = (event: PointerEvent) => {
      if (details.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !details.open) return;
      details.open = false;
      details.querySelector("summary")?.focus();
      event.preventDefault();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (details.open && event.relatedTarget instanceof Node && !details.contains(event.relatedTarget)) details.open = false;
    };
    document.addEventListener("pointerdown", dismiss);
    details.addEventListener("keydown", onKey);
    details.addEventListener("focusout", onFocusOut);
    return () => { document.removeEventListener("pointerdown", dismiss); details.removeEventListener("keydown", onKey); details.removeEventListener("focusout", onFocusOut); };
  }, [activeTab]);
  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab === "my-library" || requestedTab === "bookmarks") setActiveTab(requestedTab);
  }, []);
  const [viewMode, setViewMode] = useState<CatalogViewMode>("grid");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [viewPreferenceLoaded, setViewPreferenceLoaded] = useState(false);
  const [sortBy, setSortBy] = useState<CatalogSort>("title");
  const [facets, setFacets] = useState<CatalogFacets>(emptyFacets);
  const [infoPublication, setInfoPublication] = useState<LibraryPublication | null>(null);
  const [visibleCount, setVisibleCount] = useState(CATALOG_PAGE_SIZE);
  const [urlReady, setUrlReady] = useState(false);

  useEffect(() => {
    const restore = () => {
      const state = readCatalogUrl(new URLSearchParams(window.location.search));
      onSelectSubject(state.subject);
      setFacets({ ...emptyFacets, ...state.facets });
      setSortBy(state.sort);
      if (state.layout) setViewMode(state.layout);
    };
    restore();
    setUrlReady(true);
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [onSelectSubject]);

  useEffect(() => {
    if (!urlReady || !viewPreferenceLoaded) return;
    const url = new URL(window.location.href);
    url.search = writeCatalogUrl(url.searchParams, selectedSubject, facets, sortBy, viewMode).toString();
    window.history.replaceState(window.history.state, "", url);
  }, [urlReady, viewPreferenceLoaded, selectedSubject, facets, sortBy, viewMode]);

  useEffect(() => {
    try {
      const savedView = localStorage.getItem("lycium-library-catalog-view:v1");
      if (!new URLSearchParams(window.location.search).has("layout") && (savedView === "grid" || savedView === "list")) setViewMode(savedView);
      if (localStorage.getItem("lycium-library-grid-density:v1") === "compact") setDensity("compact");
    } catch { /* Catalog view preference is optional. */ }
    setViewPreferenceLoaded(true);
  }, []);
  useEffect(() => {
    if (!viewPreferenceLoaded) return;
    try { localStorage.setItem("lycium-library-catalog-view:v1", viewMode); } catch { /* Catalog view preference is optional. */ }
  }, [viewMode, viewPreferenceLoaded]);
  useEffect(() => {
    if (!viewPreferenceLoaded) return;
    try { localStorage.setItem("lycium-library-grid-density:v1", density); } catch { /* Optional preference. */ }
  }, [density, viewPreferenceLoaded]);

  const normalizedQuery = query.trim().toLowerCase();
  useEffect(() => {
    setVisibleCount(CATALOG_PAGE_SIZE);
  }, [activeTab, selectedSubject, facets, sortBy, normalizedQuery]);
  const subjectGroups = useMemo(() => {
    const subjects = [...new Set(publications.flatMap((item) => item.subjects))].filter(Boolean);
    return [...librarySubjectCategories.map((category) => category.label as string), "Other subjects"]
      .map((group) => [group, subjects.filter((subject) => librarySubjectCategory(subject) === group)
        .sort((left, right) => left.localeCompare(right))] as const)
      .filter(([, options]) => options.length > 0);
  }, [publications]);
  const searchPublicationIds = useMemo(() => new Set(searchHits.map(hit => hit.publication.id)), [searchHits]);
  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const facetOptions = useMemo(() => {
    const values: Record<CatalogFacetKey, Set<string>> = { publicationType: new Set(), academicLevel: new Set(), language: new Set(), publisher: new Set(), author: new Set(), license: new Set(), format: new Set(), year: new Set(), availability: new Set() };
    for (const publication of publications) {
      if (publication.publicationType) values.publicationType.add(publication.publicationType);
      if (publication.academicLevel) values.academicLevel.add(publication.academicLevel);
      if (publication.language) values.language.add(publication.language);
      if (publication.publisher) values.publisher.add(publication.publisher);
      publication.authors.forEach((author) => { if (author) values.author.add(author); });
      publication.editors?.forEach((editor) => { if (editor) values.author.add(editor); });
      if (publication.license.name) values.license.add(publication.license.name);
      const editions = catalogEditions[publication.id] ?? [];
      const canRead = editions.some((edition) => hasNormalizedContent(edition) || Boolean(resolveEditionDocumentSource(edition) && resolveEditionDocumentSource(edition)?.kind !== "federated"));
      const canReadAtSource = editions.some((edition) => resolveEditionDocumentSource(edition)?.kind === "federated");
      values.availability.add(canRead ? "Read in Lycium" : canReadAtSource ? "Read at source" : "Details only");
      for (const edition of editions) {
        const year = edition.publishedAt?.slice(0, 4);
        if (year && /^\d{4}$/.test(year)) values.year.add(year);
        if (edition.externalSource?.format) values.format.add(edition.externalSource.format.toUpperCase());
        if (edition.originalDocumentPath || edition.assets.some((asset) => asset.mediaType === "application/pdf")) values.format.add("PDF");
        if (edition.assets.some((asset) => asset.mediaType === "application/epub+zip")) values.format.add("EPUB");
      }
    }
    return Object.fromEntries(Object.entries(values).map(([key, set]) => [key, [...set].sort((a, b) => a.localeCompare(b))])) as Record<CatalogFacetKey, string[]>;
  }, [catalogEditions, publications]);
  const activeFacetCount = Object.values(facets).filter(Boolean).length + (selectedSubject === "All subjects" ? 0 : 1);

  const recentOrder = useMemo(() => {
    const map = new Map<string, number>();
    readingHistory.forEach((item, index) => map.set(item.publication.id, index));
    return map;
  }, [readingHistory]);
  const myLibraryCount = new Set([...favoriteIds, ...readingHistory.map((item) => item.publication.id)]).size;
  useEffect(() => {
    const recent = new Set(readingHistory.map(item => item.publication.id));
    const hasFilters = selectedSubject !== "All subjects" || Object.values(facets).some(Boolean);
    if (activeTab !== "my-library" && !hasFilters) { onSearchScopeChange(null); return; }
    onSearchScopeChange(publications.filter(book => {
      if (activeTab === "my-library") {
        const saved = favoriteIdSet.has(book.id);
        if (personalView === "saved" ? !saved : personalView === "recent" ? !recent.has(book.id) : !saved && !recent.has(book.id)) return false;
      }
      return matchesCatalogFacets(book, catalogEditions[book.id] ?? [], facets, selectedSubject);
    }).map(book => book.id));
  }, [activeTab, personalView, favoriteIdSet, readingHistory, onSearchScopeChange, publications, catalogEditions, facets, selectedSubject]);

  const filteredPublications = useMemo(() => {
    const base = selectCatalogPublications(publications, catalogEditions, facets, selectedSubject, normalizedQuery, searchPublicationIds).filter((item) => {
      if (activeTab === "my-library" && !favoriteIdSet.has(item.id) && !recentOrder.has(item.id)) {
        return false;
      }
      if (activeTab === "my-library" && personalView === "saved" && !favoriteIdSet.has(item.id)) return false;
      if (activeTab === "my-library" && personalView === "recent" && !recentOrder.has(item.id)) return false;
      return true;
    });

    return [...base].sort((a, b) => {
      if (sortBy === "author") return (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "");
      if (sortBy === "published") {
        const dateA = preferredLibraryEdition(a, catalogEditions[a.id] ?? [])?.publishedAt ?? "";
        const dateB = preferredLibraryEdition(b, catalogEditions[b.id] ?? [])?.publishedAt ?? "";
        return dateB.localeCompare(dateA);
      }
      if (sortBy === "recent") {
        const rankA = recentOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const rankB = recentOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        return rankA !== rankB ? rankA - rankB : a.title.localeCompare(b.title);
      }
      return a.title.localeCompare(b.title);
    });
  }, [activeTab, catalogEditions, favoriteIdSet, facets, normalizedQuery, personalView, publications, recentOrder, searchPublicationIds, selectedSubject, sortBy]);
  const visibleSearchHits = activeTab === "my-library" ? searchHits.filter(hit =>
    personalView === "saved" ? favoriteIds.includes(hit.publication.id)
      : personalView === "recent" ? recentOrder.has(hit.publication.id)
        : favoriteIds.includes(hit.publication.id) || recentOrder.has(hit.publication.id),
  ) : searchHits;
  const hasVisibleSearchResults = (searchResultMode !== "passages" && filteredPublications.length > 0)
    || (searchResultMode !== "publications" && visibleSearchHits.length > 0);

  const allBookmarks = useMemo(() => {
    if (activeTab !== "bookmarks") return [];
    return publications.flatMap((book) =>
      (catalogEditions[book.id] ?? []).flatMap((bookEdition) =>
        listEditionBookmarks(book.id, bookEdition.id).map((bm) => ({ book, edition: bookEdition, bookmark: bm })),
      ),
    );
  }, [activeTab, catalogEditions, publications]);

  return (
    <main id="main-content" className={`library-catalog ${styles.catalog}`} data-view-mode={viewMode} data-density={density}>
      <div className="library-catalog-inner">
        <header className="library-catalog-heading">
          <div>
            <h1>{activeTab === "my-library" ? "My Library" : activeTab === "bookmarks" ? "Bookmarks" : "All publications"}</h1>
          </div>
          <nav className="library-catalog-tabs" aria-label="Library sections">
            <button type="button" aria-pressed={activeTab === "discover"} onClick={() => setActiveTab("discover")}>
              Discover
            </button>
            <button type="button" aria-pressed={activeTab === "my-library"} onClick={() => setActiveTab("my-library")}>
              My Library ({myLibraryCount})
            </button>
            <button type="button" aria-pressed={activeTab === "bookmarks"} onClick={() => setActiveTab("bookmarks")}>
              Bookmarks
            </button>
          </nav>
        </header>

        {activeTab === "my-library" && <div className="library-personal-views" role="group" aria-label="Personal library view">
          {([ ["all", "All personal books"], ["saved", "Saved"], ["recent", "Recently opened"] ] as const).map(([value, label]) =>
            <button key={value} type="button" aria-pressed={personalView === value} onClick={() => setPersonalView(value)}>{label}</button>)}
        </div>}

        <label className="library-search">
          <Search size={19} />
          <input
            type="search"
            aria-label="Search books, topics, authors, and subjects"
            placeholder="Search books, topics, authors, and subjects…"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </label>

        {activeTab !== "bookmarks" && (
          <div className="library-catalog-controls">
            <label className="library-subject-select">
              <span>Subject</span>
              <select aria-label="Filter by subject" value={selectedSubject} onChange={(event) => onSelectSubject(event.target.value)}>
                <option value="All subjects">All subjects</option>
                {subjectGroups.map(([group, options]) => (
                  <optgroup key={group} label={group}>
                    {options.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="library-view-controls">
              {Object.entries(facetOptions).some(([, options]) => options.length > 1) && <details ref={filterDetailsRef} className="library-extra-filters">
                <summary><span>Filters{activeFacetCount ? ` (${activeFacetCount})` : ""}</span><ChevronDown size={14} /></summary>
                <div className="library-extra-filters-panel">
                  {(Object.keys(facetLabels) as CatalogFacetKey[]).filter((key) => facetOptions[key].length > 1).map((key) => <label key={key}>{facetLabels[key]}<select value={facets[key]} onChange={(event) => setFacets((current) => ({ ...current, [key]: event.target.value }))}><option value="">Any</option>{facetOptions[key].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>)}
                  {(activeFacetCount > 0 || selectedSubject !== "All subjects") && <button type="button" onClick={() => { setFacets(emptyFacets); onSelectSubject("All subjects"); }}>Clear filters</button>}
                </div>
              </details>}
              <label className="library-sort-select">
                <span className="sr-only">Sort books</span>
                <select aria-label="Sort books" value={sortBy} onChange={(e) => setSortBy(e.target.value as CatalogSort)}>
                  <option value="title">Sort: Title</option>
                  <option value="author">Sort: Author</option>
                  <option value="published">Sort: Published</option>
                  <option value="recent">Sort: Recently opened</option>
                </select>
              </label>
              <div className="library-view-toggle" role="group" aria-label="Catalog layout">
                <button type="button" aria-label="Grid view" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}>
                  <LayoutGrid size={15} />
                </button>
                <button type="button" aria-label="List view" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}>
                  <List size={15} />
                </button>
              </div>
              {viewMode === "grid" && <label className="library-sort-select"><span className="sr-only">Grid density</span><select aria-label="Grid density" value={density} onChange={event => setDensity(event.target.value as "comfortable" | "compact")}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>}
            </div>
          </div>
        )}

        {activeTab !== "bookmarks" && (selectedSubject !== "All subjects" || activeFacetCount > 0) && <div className="library-active-filters" aria-label="Active catalog filters">
          <span>Active filters</span>
          {selectedSubject !== "All subjects" && <button type="button" aria-label={`Remove subject filter ${selectedSubject}`} onClick={() => onSelectSubject("All subjects")}>Subject: {selectedSubject} <span aria-hidden="true">×</span></button>}
          {(Object.keys(facetLabels) as CatalogFacetKey[]).filter(key => facets[key]).map(key => <button type="button" key={key} aria-label={`Remove ${facetLabels[key]} filter`} onClick={() => setFacets(current => ({ ...current, [key]: "" }))}>{facetLabels[key]}: {facets[key]} <span aria-hidden="true">×</span></button>)}
          <button type="button" className="library-clear-filters" onClick={() => { setFacets(emptyFacets); onSelectSubject("All subjects"); }}>Clear all</button>
        </div>}

        {activeTab !== "bookmarks" && !(activeTab === "my-library" && personalView === "saved") && !normalizedQuery && readingHistory.length > 0 && (
          <section className="library-reading-shelf" aria-labelledby="library-reading-shelf-title">
            <div className="library-section-heading">
              <h2 id="library-reading-shelf-title">Continue reading</h2>
              <span>Saved on this browser</span>
            </div>
            <div className="library-reading-progress-grid">
            {readingHistory.slice(0, activeTab === "my-library" && personalView === "recent" ? undefined : 6).map(({ publication: book, edition: bookEdition, position, progress }) => {
                const authorLine = book.authors.length > 2 ? `${book.authors.slice(0, 2).join(", ")} et al.` : book.authors.join(", ");
                const cover = publicationCoverAsset(book, catalogEditions[book.id] ?? []) ?? bookEdition.assets.find(asset => asset.id === book.coverAssetId);
                const lastRead = position.updatedAt
                  ? `Last read ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(position.updatedAt))}`
                  : "Saved reading position";
                return (
                  <article className="library-reading-progress-card" key={`${book.id}:${bookEdition.id}`}>
                    <div className="library-reading-progress-top">
                      <button type="button" className="library-reading-progress-open" aria-label={`Continue reading ${book.title}`} onClick={() => onOpenPublication(book, bookEdition)}>
                        {cover ? <img className="library-reading-cover" src={libraryAssetUrl(cover.path)} alt="" loading="lazy" /> : <BookOpen size={18} />}
                        <span><strong>{book.title}</strong><small>{authorLine || book.subjects[0] || "Open textbook"}</small></span>
                        <ArrowRight size={16} />
                      </button>
                      <button type="button" className="library-icon-btn" aria-label={`Remove ${book.title} from reading history`} title="Remove from reading history" onClick={() => {
                        if (window.confirm(`Remove ${book.title} from reading history? Its saved reading position will be cleared. Saved books and bookmarks will remain.`)) onRemoveHistory(book.id, bookEdition.id);
                      }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="library-reading-progress-track" role="progressbar" aria-label={`${book.title} reading progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                      <span style={{ width: `${progress}%` }} />
                    </div>
                    <div className="library-reading-progress-meta">
                      <span>{lastRead}</span>
                      <strong>{progress}%</strong>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {normalizedQuery && (
          <section className="library-search-results" aria-label="Search results">
            <div className="library-search-results-heading">
              <div>
                <span className="library-eyebrow">SEARCH</span>
                <h2>Results for “{query.trim()}”</h2>
              </div>
              <div className="library-search-result-tabs" role="group" aria-label="Search result type">
                {(["all", "publications", "passages"] as const).map((mode) => (
                  <button key={mode} aria-pressed={searchResultMode === mode} onClick={() => onSearchResultModeChange(mode)}>
                    {mode === "all" ? "All results" : mode[0]!.toUpperCase() + mode.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            {searchResultMode !== "publications" && searching && <p role="status">Searching indexed passages…</p>}
            {searchResultMode !== "publications" && searchError && (
              <div className="library-search-failure" role="alert">
                <div>
                  <strong>Passage search couldn’t complete.</strong>
                  <p>{searchError}</p>
                </div>
                <button onClick={onRetrySearch}>Try again</button>
              </div>
            )}
            {searchResultMode !== "passages" && filteredPublications.length > 0 && (
              <div className="library-search-publication-results" aria-label={`${filteredPublications.length} publication results`}>
                <h3>Publications <span>{filteredPublications.length}</span></h3>
                {filteredPublications.slice(0, visibleCount).map((book) => {
                  const edition = preferredLibraryEdition(book, catalogEditions[book.id] ?? []);
                  const cover = publicationCoverAsset(book, catalogEditions[book.id] ?? []);
                  const authorLine = book.authors.length > 2 ? `${book.authors.slice(0, 2).join(", ")} et al.` : book.authors.join(", ");
                  return <button key={book.id} onClick={() => { if (edition) onOpenPublication(book, edition); onQueryChange(""); }}>
                    <LibraryCoverImage src={cover ? libraryAssetUrl(cover.path) : undefined} fallback={<LibrarySearchCoverFallback title={book.title} author={authorLine} subject={book.subjects[0] ?? book.publicationType ?? "Open textbook"} />} />
                    <span><strong>{book.title}</strong><small>{authorLine || "Author not listed"} · {book.publisher}</small><small>{book.subjects.join(", ")}{edition?.version ? ` · ${edition.version}` : ""}</small></span>
                    <ArrowRight size={15} />
                  </button>;
                })}
              </div>
            )}
            {searchResultMode !== "passages" && visibleCount < filteredPublications.length && <div className="library-catalog-pagination">
              <span>Showing {visibleCount} of {filteredPublications.length} publications</span>
              <button type="button" onClick={() => setVisibleCount(count => count + CATALOG_PAGE_SIZE)}>Show more publications <ChevronDown size={15} aria-hidden="true" /></button>
            </div>}
            {!searching && !searchError && searchResultMode !== "publications" && visibleSearchHits.length > 0 && <h3 className="library-search-group-heading">Passages <span>{visibleSearchHits.length}{searchHasMore ? "+" : ""}</span></h3>}
            {!searching &&
              !searchError &&
              searchResultMode !== "publications" &&
              visibleSearchHits.map((hit) => (
                <div className="library-search-result" key={hit.passage.id}>
                  <button
                    onClick={() => {
                      onOpenSearchHit(hit);
                      onQueryChange("");
                    }}
                  >
                    <span>
                      {hit.publication.title} · {hit.edition.version} · {hit.node.title}
                      {hit.passage.sourcePage ? ` · PDF p. ${hit.passage.sourcePage}` : ""}
                    </span>
                    <small>
                      <SearchSnippet hit={hit} />
                    </small>
                  </button>
                  <small className={styles.passageAttribution}>{hit.passage.attribution || hit.passage.license?.attribution || hit.publication.license.attribution}</small>
                  {resolveEditionDocumentSource(hit.edition) && hit.passage.sourcePage && (
                    <button
                      className="library-search-pdf-link"
                      onClick={() => {
                        onOpenSourcePassage(hit);
                        onQueryChange("");
                      }}
                    >
                      Open original PDF at page {hit.passage.sourcePage}
                    </button>
                  )}
                </div>
              ))}
            {(searchResultMode === "publications" || (!searching && !searchError)) && !hasVisibleSearchResults && (
              <p className="library-search-no-results">No publication or passage matches. Try another term or subject.</p>
            )}
            {searchHasMore && searchResultMode !== "publications" && (
              <button className="library-search-more" onClick={onLoadMoreSearch} disabled={searching}>
                {searching ? "Loading…" : "Show more passage results"}
              </button>
            )}
            {searchResultMode !== "publications" && visibleSearchHits.length > 0 && <p className="library-search-scope">Full-text results cover indexed passages, not every publication in the catalog.</p>}
          </section>
        )}

        {activeTab === "bookmarks" ? (
          <section aria-labelledby="library-bookmarks-tab-heading">
            <div className="library-section-heading">
              <h2 id="library-bookmarks-tab-heading">Saved bookmarks</h2>
              <span>{allBookmarks.length} {allBookmarks.length === 1 ? "bookmark" : "bookmarks"}</span>
            </div>
            {allBookmarks.length === 0 ? (
              <div className="library-empty">
                <Bookmark size={24} />
                <strong>No bookmarks yet</strong>
                <span>Bookmark sections or PDF pages while reading to jump back quickly.</span>
              </div>
            ) : (
              <div className="library-catalog-bookmarks-list">
                {allBookmarks.map(({ book, edition, bookmark }) => (
                  <button
                    key={bookmark.id}
                    type="button"
                    className="library-catalog-bookmark-item"
                    onClick={() => onOpenBookmark(book, edition, bookmark)}
                  >
                    <Bookmark size={16} />
                    <span>
                      <strong>{bookmark.title}</strong>
                      <small>
                        {book.title} · {bookmark.mode === "original" && bookmark.pageNumber ? `PDF p. ${bookmark.pageNumber}` : "Text"}
                      </small>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : !normalizedQuery ? (
          <section aria-labelledby="library-results-heading">
            <div className="library-section-heading">
              <h2 id="library-results-heading">
                {activeTab === "my-library"
                  ? "My Library"
                  : selectedSubject === "All subjects"
                    ? "Open textbooks and resources"
                    : `${selectedSubject} books`}
              </h2>
              <span>
                {filteredPublications.length} {filteredPublications.length === 1 ? "title" : "titles"}
              </span>
            </div>
            {searchResultMode === "passages" && normalizedQuery ? (
              <div className="library-empty">
                <Search size={22} />
                <strong>Showing passage matches</strong>
                <span>Choose All results to see matching publications.</span>
              </div>
            ) : filteredPublications.length ? (
              <>
              <div
                className={`${viewMode === "list" ? "library-book-list" : "library-book-grid"} ${
                  viewMode === "grid" && filteredPublications.length === 1
                    ? "is-single"
                    : viewMode === "grid" && filteredPublications.length === 2
                      ? "is-double"
                      : ""
                }`}
              >
                {filteredPublications.slice(0, visibleCount).map((book) => {
                  const bookEdition = preferredLibraryEdition(book, catalogEditions[book.id] ?? []);
                  if (!bookEdition) return null;
                  const cover = publicationCoverAsset(book, catalogEditions[book.id] ?? []) ?? bookEdition.assets.find(asset => asset.id === book.coverAssetId);
                  const authorLine = book.authors.length > 2 ? `${book.authors.slice(0, 2).join(", ")} et al.` : book.authors.join(", ");
                  const subject = book.subjects[0] ?? "Lycium Library";
                  const documentSource = resolveEditionDocumentSource(bookEdition);
                  const canReadInLycium = hasNormalizedContent(bookEdition) || Boolean(documentSource && documentSource.kind !== "federated");
                  const availability = canReadInLycium
                    ? "Read in Lycium"
                    : documentSource?.kind === "federated"
                      ? "Read at source"
                      : "Details only";
                  const coverTone = /chemistry/i.test(subject)
                    ? "tone-chemistry"
                    : /education|library science/i.test(subject)
                      ? "tone-education"
                      : /mathematics/i.test(subject)
                        ? "tone-mathematics"
                        : "tone-reference";
                  const isFav = favoriteIds.includes(book.id);
                  return (
                    <article className="library-book-card" key={book.id}>
                      <button
                        type="button"
                        className="library-book-open"
                        onClick={() => onOpenPublication(book, bookEdition)}
                        aria-label={`${availability}: ${book.title}, by ${authorLine || "author not listed"}`}
                      >
                        <span className="library-book-model">
                          <span className="library-book-pages" aria-hidden="true" />
                          <span className={`library-book-cover ${cover ? "has-cover-image" : `is-fallback ${coverTone}`}`}>
                            <LibraryCoverImage src={cover ? libraryAssetUrl(cover.path) : undefined} fallback={
                              <>
                                <span className="library-cover-subject">{subject}</span>
                                <strong className="library-cover-title">{book.title}</strong>
                                <small>{book.publisher}</small>
                              </>
                            } />
                          </span>
                        </span>
                        <span className="library-book-info">
                          <strong>{book.title}</strong>
                          <span>{authorLine || "Author not listed"}</span>
                          {viewMode === "list" && <span className="library-book-bibliography">
                            {[book.publisher, (bookEdition.publishedAt ?? book.publishedAt)?.slice(0, 4), subject,
                              bookEdition.externalSource?.format?.toUpperCase() ?? (bookEdition.originalDocumentPath ? "PDF" : undefined),
                            ].filter(Boolean).join(" · ")}
                          </span>}
                        </span>
                      </button>
                      <div className="library-book-card-actions">
                        <span className="library-book-format-label">{availability}</span>
                        <div className="library-book-card-btns">
                          <button
                            type="button"
                            className="library-icon-btn"
                            aria-label={isFav ? `Remove ${book.title} from My Library` : `Save ${book.title} to My Library`}
                            aria-pressed={isFav}
                            onClick={() => onToggleFavorite(book.id)}
                          >
                            <Heart size={14} fill={isFav ? "currentColor" : "none"} />
                          </button>
                          <button
                            type="button"
                            className="library-icon-btn"
                            aria-label={`Book info for ${book.title}`}
                            onClick={() => setInfoPublication(book)}
                          >
                            <Info size={14} />
                          </button>
                          <LibraryPublicationActions publication={book} edition={bookEdition} onRead={() => onOpenPublication(book, bookEdition)} />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              {visibleCount < filteredPublications.length && (
                <div className="library-catalog-pagination">
                  <span>Showing {visibleCount} of {filteredPublications.length} titles</span>
                  <button type="button" onClick={() => setVisibleCount((count) => count + CATALOG_PAGE_SIZE)}>
                    Show more titles <ChevronDown size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
              </>
            ) : (
              <div className="library-empty">
                <BookOpen size={24} />
                <strong>{activeTab === "my-library" && personalView === "recent" ? "No recently opened books" : activeTab === "my-library" ? "Your library is empty" : "No matching books"}</strong>
                <span>{activeTab === "my-library" && personalView === "recent" ? "Books you open will appear here." : activeTab === "my-library" ? "Save books with the heart icon to find them here." : "Try a different search or subject."}</span>
              </div>
            )}
          </section>
        ) : null}

        <footer className="library-catalog-footer">
          <span>Reading availability varies by edition. Check each title for its source, formats, and license.</span>
          <a href="https://creativecommons.org/licenses/" target="_blank" rel="noreferrer">
            About open licenses <ExternalLink size={13} />
          </a>
        </footer>
      </div>

      {infoPublication && (
        <LibraryBookInfoModal
          publication={infoPublication}
          editions={catalogEditions[infoPublication.id] ?? []}
          isFavorite={favoriteIds.includes(infoPublication.id)}
          hasReadingProgress={readingHistory.some((item) => item.publication.id === infoPublication.id)}
          onToggleFavorite={onToggleFavorite}
          onRead={(pub, ed) => onOpenPublication(pub, ed)}
          onClose={() => setInfoPublication(null)}
        />
      )}
    </main>
  );
}
