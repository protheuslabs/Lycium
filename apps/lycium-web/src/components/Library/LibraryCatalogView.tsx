"use client";

import { useEffect, useMemo, useState } from "react";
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
type CatalogFacetKey = "publicationType" | "academicLevel" | "language" | "publisher" | "author" | "license" | "format" | "year" | "availability";
type CatalogFacets = Record<CatalogFacetKey, string>;
const emptyFacets: CatalogFacets = { publicationType: "", academicLevel: "", language: "", publisher: "", author: "", license: "", format: "", year: "", availability: "" };
const facetLabels: Record<CatalogFacetKey, string> = { publicationType: "Publication type", academicLevel: "Academic level", language: "Language", publisher: "Publisher", author: "Author or editor", license: "License", format: "Format", year: "Publication year", availability: "Reading availability" };

const allNodes = (nodes: LibraryContentNode[]): LibraryContentNode[] =>
  nodes.flatMap((node) => [node, ...allNodes(node.children ?? [])]);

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
  onOpenSourcePassage: (hit: LibrarySearchHit) => void;
  onOpenBookmark: (book: LibraryPublication, edition: LibraryEdition, bookmark: LibraryBookmark) => void;
}) {
  const [activeTab, setActiveTab] = useState<CatalogTab>("discover");
  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab === "my-library" || requestedTab === "bookmarks") setActiveTab(requestedTab);
  }, []);
  const [viewMode, setViewMode] = useState<CatalogViewMode>("grid");
  const [viewPreferenceLoaded, setViewPreferenceLoaded] = useState(false);
  const [sortBy, setSortBy] = useState<CatalogSort>("title");
  const [facets, setFacets] = useState<CatalogFacets>(emptyFacets);
  const [infoPublication, setInfoPublication] = useState<LibraryPublication | null>(null);

  useEffect(() => {
    try {
      const savedView = localStorage.getItem("lycium-library-catalog-view:v1");
      if (savedView === "grid" || savedView === "list") setViewMode(savedView);
    } catch { /* Catalog view preference is optional. */ }
    setViewPreferenceLoaded(true);
  }, []);
  useEffect(() => {
    if (!viewPreferenceLoaded) return;
    try { localStorage.setItem("lycium-library-catalog-view:v1", viewMode); } catch { /* Catalog view preference is optional. */ }
  }, [viewMode, viewPreferenceLoaded]);

  const normalizedQuery = query.trim().toLowerCase();
  const subjects = ["All subjects", ...new Set(publications.flatMap((item) => item.subjects))];
  const subjectGroups = useMemo(() => {
    const groups = new Map<string, Array<{ value: string; label: string }>>();
    for (const subject of subjects.slice(1)) {
      const separator = subject.indexOf(" - ");
      const group = separator > 0 ? subject.slice(0, separator) : "Other subjects";
      const label = separator > 0 ? subject.slice(separator + 3) : subject;
      groups.set(group, [...(groups.get(group) ?? []), { value: subject, label }]);
    }
    return [...groups.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([group, options]) => [group, options.sort((left, right) => left.label.localeCompare(right.label))] as const);
  }, [publications]);
  const searchPublicationIds = new Set(searchHits.map((hit) => hit.publication.id));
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

  const filteredPublications = useMemo(() => {
    const base = publications.filter((item) => {
      if (activeTab === "my-library" && !favoriteIds.includes(item.id) && !recentOrder.has(item.id)) {
        return false;
      }
      const subjectMatch = selectedSubject === "All subjects" || item.subjects.includes(selectedSubject);
      const editions = catalogEditions[item.id] ?? [];
      const canRead = editions.some((edition) => hasNormalizedContent(edition) || Boolean(resolveEditionDocumentSource(edition) && resolveEditionDocumentSource(edition)?.kind !== "federated"));
      const canReadAtSource = editions.some((edition) => resolveEditionDocumentSource(edition)?.kind === "federated");
      const formatValues = new Set(editions.flatMap((edition) => [
        ...(edition.externalSource?.format ? [edition.externalSource.format.toUpperCase()] : []),
        ...(edition.originalDocumentPath || edition.assets.some((asset) => asset.mediaType === "application/pdf") ? ["PDF"] : []),
        ...(edition.assets.some((asset) => asset.mediaType === "application/epub+zip") ? ["EPUB"] : []),
      ]));
      const yearValues = editions.map((edition) => edition.publishedAt?.slice(0, 4) ?? "");
      const availability = canRead ? "Read in Lycium" : canReadAtSource ? "Read at source" : "Details only";
      const matchesFacets = (!facets.publicationType || item.publicationType === facets.publicationType)
        && (!facets.academicLevel || item.academicLevel === facets.academicLevel)
        && (!facets.language || item.language === facets.language)
        && (!facets.publisher || item.publisher === facets.publisher)
        && (!facets.author || item.authors.includes(facets.author) || item.editors?.includes(facets.author))
        && (!facets.license || item.license.name === facets.license)
        && (!facets.format || formatValues.has(facets.format))
        && (!facets.year || yearValues.includes(facets.year))
        && (!facets.availability || availability === facets.availability);
      const metadataMatch = `${item.title} ${item.subtitle ?? ""} ${item.authors.join(" ")} ${(item.editors ?? []).join(" ")} ${item.publisher} ${item.subjects.join(" ")} ${(item.tags ?? []).join(" ")} ${item.isbn ?? ""} ${(item.externalIdentifiers ?? []).map((identifier) => identifier.value).join(" ")}`
        .toLowerCase()
        .includes(normalizedQuery);
      return subjectMatch && matchesFacets && (!normalizedQuery || metadataMatch || searchPublicationIds.has(item.id));
    });

    return [...base].sort((a, b) => {
      if (sortBy === "author") return (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "");
      if (sortBy === "published") {
        const dateA = catalogEditions[a.id]?.[0]?.publishedAt ?? "";
        const dateB = catalogEditions[b.id]?.[0]?.publishedAt ?? "";
        return dateB.localeCompare(dateA);
      }
      if (sortBy === "recent") {
        const rankA = recentOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const rankB = recentOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        return rankA !== rankB ? rankA - rankB : a.title.localeCompare(b.title);
      }
      return a.title.localeCompare(b.title);
    });
  }, [activeTab, catalogEditions, favoriteIds, facets, normalizedQuery, publications, recentOrder, searchPublicationIds, selectedSubject, sortBy]);
  const hasVisibleSearchResults = (searchResultMode !== "passages" && filteredPublications.length > 0)
    || (searchResultMode !== "publications" && searchHits.length > 0);

  const allBookmarks = useMemo(() => {
    if (activeTab !== "bookmarks") return [];
    return publications.flatMap((book) =>
      (catalogEditions[book.id] ?? []).flatMap((bookEdition) =>
        listEditionBookmarks(book.id, bookEdition.id).map((bm) => ({ book, edition: bookEdition, bookmark: bm })),
      ),
    );
  }, [activeTab, catalogEditions, publications]);

  return (
    <main id="main-content" className={`library-catalog ${styles.catalog}`} data-view-mode={viewMode}>
      <div className="library-catalog-inner">
        <header className="library-catalog-heading">
          <div>
            <span className="library-eyebrow">LYCIUM LIBRARY</span>
            <h1>Library</h1>
            <p>Discover open textbooks and learning resources, with clear links to their original sources.</p>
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
                    {options.map((subject) => <option key={subject.value} value={subject.value}>{subject.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="library-view-controls">
              {Object.entries(facetOptions).some(([, options]) => options.length > 1) && <details className="library-extra-filters">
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
            </div>
          </div>
        )}

        {activeTab !== "bookmarks" && !normalizedQuery && readingHistory.length > 0 && (
          <section className="library-reading-shelf" aria-labelledby="library-reading-shelf-title">
            <div className="library-section-heading">
              <h2 id="library-reading-shelf-title">Continue reading</h2>
              <span>Saved on this browser</span>
            </div>
            <div className="library-reading-progress-grid">
              {readingHistory.map(({ publication: book, edition: bookEdition, position, progress }) => {
                const authorLine = book.authors.length > 2 ? `${book.authors.slice(0, 2).join(", ")} et al.` : book.authors.join(", ");
                const cover = book.coverAssetId ? bookEdition.assets.find((asset) => asset.id === book.coverAssetId) : undefined;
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
                      <button type="button" className="library-icon-btn" aria-label={`Remove ${book.title} from reading history`} title="Remove from reading history" onClick={() => onRemoveHistory(book.id, bookEdition.id)}>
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
            {searching && <p role="status">Searching Lycium Library…</p>}
            {searchError && (
              <div className="library-search-failure" role="alert">
                <div>
                  <strong>Library search couldn’t complete.</strong>
                  <p>{searchError}</p>
                </div>
                <button onClick={onRetrySearch}>Try again</button>
              </div>
            )}
            {!searching && !searchError && searchResultMode !== "passages" && filteredPublications.length > 0 && (
              <div className="library-search-publication-results">
                {filteredPublications.map((book) => {
                  const edition = catalogEditions[book.id]?.[0];
                  const cover = edition && book.coverAssetId ? edition.assets.find((asset) => asset.id === book.coverAssetId) : undefined;
                  const authorLine = book.authors.length > 2 ? `${book.authors.slice(0, 2).join(", ")} et al.` : book.authors.join(", ");
                  return <button key={book.id} onClick={() => { const start = edition && (allNodes(edition.content).find((node) => node.kind === "chapter") ?? edition.content[0]); if (edition && start) onOpenPublication(book, edition, start); onQueryChange(""); }}>
                    {cover ? <img src={libraryAssetUrl(cover.path)} alt="" loading="lazy" /> : <LibrarySearchCoverFallback title={book.title} author={authorLine} subject={book.subjects[0] ?? book.publicationType ?? "Open textbook"} />}
                    <span><strong>{book.title}</strong><small>{authorLine || "Author not listed"} · {book.publisher}</small><small>{book.subjects.join(", ")}{edition?.version ? ` · ${edition.version}` : ""}</small></span>
                    <ArrowRight size={15} />
                  </button>;
                })}
              </div>
            )}
            {!searching &&
              !searchError &&
              searchResultMode !== "publications" &&
              searchHits.map((hit) => (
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
                  {hit.edition.originalDocumentPath && hit.passage.sourcePage && (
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
            {!searching && !searchError && !hasVisibleSearchResults && (
              <p className="library-search-no-results">No publication or passage matches. Try another term or subject.</p>
            )}
            {searchHasMore && searchResultMode !== "publications" && (
              <button className="library-search-more" onClick={onLoadMoreSearch} disabled={searching}>
                {searching ? "Loading…" : "Show more passage results"}
              </button>
            )}
            {searchResultMode !== "publications" && searchHits.length > 0 && <p className="library-search-scope">Full-text results cover indexed passages, not every publication in the catalog.</p>}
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
              <div
                className={`${viewMode === "list" ? "library-book-list" : "library-book-grid"} ${
                  viewMode === "grid" && filteredPublications.length === 1
                    ? "is-single"
                    : viewMode === "grid" && filteredPublications.length === 2
                      ? "is-double"
                      : ""
                }`}
              >
                {filteredPublications.map((book) => {
                  const bookEdition = catalogEditions[book.id]?.[0];
                  if (!bookEdition) return null;
                  const startNode = allNodes(bookEdition.content).find((node) => node.kind === "chapter") ?? bookEdition.content[0];
                  const cover = book.coverAssetId ? bookEdition.assets.find((asset) => asset.id === book.coverAssetId) : undefined;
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
                        className="library-book-open"
                        onClick={() => onOpenPublication(book, bookEdition, startNode)}
                        aria-label={`${availability}: ${book.title}, by ${authorLine || "author not listed"}`}
                      >
                        <div className="library-book-model">
                          <span className="library-book-pages" aria-hidden="true" />
                          <div className={`library-book-cover ${cover ? "has-cover-image" : `is-fallback ${coverTone}`}`}>
                            {cover ? (
                              <img src={libraryAssetUrl(cover.path)} alt="" loading="lazy" />
                            ) : (
                              <>
                                <span className="library-cover-subject">{subject}</span>
                                <strong className="library-cover-title">{book.title}</strong>
                                <small>{book.publisher}</small>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="library-book-info">
                          <strong>{book.title}</strong>
                          <span>{authorLine || "Author not listed"}</span>
                        </div>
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
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="library-empty">
                <BookOpen size={24} />
                <strong>{activeTab === "my-library" ? "Your library is empty" : "No matching books"}</strong>
                <span>{activeTab === "my-library" ? "Save books with the heart icon to find them here." : "Try a different search or subject."}</span>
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
