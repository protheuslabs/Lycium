"use client";

import { LibraryCatalogNavigation } from "./LibraryCatalogNavigation";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Bookmark, BookOpen, ExternalLink, Heart, Info, LayoutGrid, List, Search, Trash2 } from "lucide-react";
import type { LibraryContentNode, LibraryEdition, LibraryPublication } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import { libraryAssetUrl } from "./libraryRepository";
import { LibraryDiscoverShelves } from "./LibraryDiscoverShelves";
import { SearchSnippet } from "./LibraryWorkspaceContent";
import type { SavedLibraryPosition } from "./libraryReadingProgress";
import { listEditionBookmarks, type LibraryBookmark } from "./libraryBookmarks";
import { LibraryBookInfoModal } from "./LibraryBookInfoModal";
import { LibraryPublicationDetail } from "./LibraryPublicationDetail";

export type CatalogReadingHistoryItem = {
  publication: LibraryPublication;
  edition: LibraryEdition;
  position: SavedLibraryPosition;
  progress: number;
};

type CatalogTab = "discover" | "my-library" | "bookmarks";
type CatalogViewMode = "grid" | "list";
type CatalogSort = "title" | "author" | "published" | "recent";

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
  const [viewMode, setViewMode] = useState<CatalogViewMode>("grid");
  const [sortBy, setSortBy] = useState<CatalogSort>("title");
  const [showAllPublications, setShowAllPublications] = useState(false);
  const [infoPublication, setInfoPublication] = useState<LibraryPublication | null>(null);
  const [detailPublicationId, setDetailPublicationId] = useState("");

  useEffect(() => {
    setDetailPublicationId(new URLSearchParams(window.location.search).get("publication") ?? "");
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const subjects = ["All subjects", ...new Set(publications.flatMap((item) => item.subjects))];
  const subjectCategories = [
    { label: "Mathematics & statistics", match: /mathematics|statistics/i },
    { label: "Natural sciences", match: /biology|chemistry|physics|earth science|environment|ecology|conservation/i },
    { label: "Engineering & technology", match: /engineering|technology/i },
    { label: "Computer science", match: /computer science|programming|software|cryptography/i },
    { label: "Business & economics", match: /business|accounting|economics|finance|management/i },
    { label: "Health sciences", match: /medicine|health|public health/i },
    { label: "Humanities & literature", match: /humanities|literature|language|history|philosophy|arts|classics|religious/i },
    { label: "Social sciences", match: /social science|psychology|political science|international relations|law/i },
  ];
  const groupedSubjects = subjectCategories
    .map(({ label, match }) => ({ label, subjects: subjects.slice(1).filter((subject) => match.test(subject)) }))
    .filter((group) => group.subjects.length > 0);
  const categorizedSubjects = new Set(groupedSubjects.flatMap((group) => group.subjects));
  const otherSubjects = subjects.slice(1).filter((subject) => !categorizedSubjects.has(subject));
  const searchPublicationIds = new Set(searchHits.map((hit) => hit.publication.id));

  const recentOrder = useMemo(() => {
    const map = new Map<string, number>();
    readingHistory.forEach((item, index) => map.set(item.publication.id, index));
    return map;
  }, [readingHistory]);

  const filteredPublications = useMemo(() => {
    const base = publications.filter((item) => {
      if (activeTab === "my-library" && !favoriteIds.includes(item.id) && !recentOrder.has(item.id)) {
        return false;
      }
      const subjectMatch = selectedSubject === "All subjects" || item.subjects.includes(selectedSubject);
      const metadataMatch = `${item.title} ${item.subtitle ?? ""} ${item.authors.join(" ")} ${item.publisher} ${item.subjects.join(" ")} ${(item.tags ?? []).join(" ")}`
        .toLowerCase()
        .includes(normalizedQuery);
      return subjectMatch && (!normalizedQuery || metadataMatch || searchPublicationIds.has(item.id));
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
  }, [activeTab, catalogEditions, favoriteIds, normalizedQuery, publications, recentOrder, searchPublicationIds, selectedSubject, sortBy]);

  const allBookmarks = useMemo(() => {
    if (activeTab !== "bookmarks") return [];
    return publications.flatMap((book) =>
      (catalogEditions[book.id] ?? []).flatMap((bookEdition) =>
        listEditionBookmarks(book.id, bookEdition.id).map((bm) => ({ book, edition: bookEdition, bookmark: bm })),
      ),
    );
  }, [activeTab, catalogEditions, publications]);

  if (detailPublicationId) {
    const detailPublication = publications.find(item => item.id === detailPublicationId) ?? null;
    const editions = detailPublication ? catalogEditions[detailPublication.id] ?? [] : [];
    return (
      <LibraryPublicationDetail
        publication={detailPublication}
        editions={editions}
        isFavorite={Boolean(detailPublication && favoriteIds.includes(detailPublication.id))}
        hasReadingProgress={Boolean(detailPublication && readingHistory.some(item => item.publication.id === detailPublication.id))}
        onToggleFavorite={onToggleFavorite}
        onRead={onOpenPublication}
      />
    );
  }

  return (
    <main id="main-content" className="library-catalog">
      <div className="library-catalog-inner">
        <LibraryCatalogNavigation publications={publications} selectedSubject={selectedSubject} onSelectSubject={onSelectSubject}/>
        <header className="library-catalog-heading">
          <div>
            <span className="library-eyebrow">LYCIUM LIBRARY</span>
            <h1>Library</h1>
            <p>Discover open textbooks and academic resources. Read in Lycium or at the source.</p>
          </div>
          <nav className="library-catalog-tabs" aria-label="Library sections">
            <button type="button" aria-pressed={activeTab === "discover" && !showAllPublications} onClick={() => { setActiveTab("discover"); setShowAllPublications(false); onSelectSubject("All subjects"); }}>
              Discover
            </button>
            <button type="button" aria-pressed={activeTab === "discover" && showAllPublications} onClick={() => { setActiveTab("discover"); setShowAllPublications(true); onSelectSubject("All subjects"); }}>
              All publications
            </button>
            <button type="button" aria-pressed={activeTab === "my-library"} onClick={() => { setActiveTab("my-library"); setShowAllPublications(false); }}>
              My Library ({favoriteIds.length})
            </button>
            <button type="button" aria-pressed={activeTab === "bookmarks"} onClick={() => { setActiveTab("bookmarks"); setShowAllPublications(false); }}>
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
            <label className="library-sort-select">
              <span className="sr-only">Filter by academic subject</span>
              <select aria-label="Filter by academic subject" value={selectedSubject} onChange={(event) => onSelectSubject(event.target.value)}>
                <option value="All subjects">All subjects</option>
                {groupedSubjects.map((group) => (
                  <optgroup label={group.label} key={group.label}>
                    {group.subjects.map((subject) => <option value={subject} key={subject}>{subject}</option>)}
                  </optgroup>
                ))}
                {otherSubjects.length > 0 && (
                  <optgroup label="Other subjects">
                    {otherSubjects.map((subject) => <option value={subject} key={subject}>{subject}</option>)}
                  </optgroup>
                )}
              </select>
            </label>
            <div className="library-view-controls">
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
                        {cover ? (
                          <img
                            src={libraryAssetUrl(cover.path)}
                            alt=""
                            loading="lazy"
                            style={{ width: 42, aspectRatio: "2 / 3", objectFit: "cover", flex: "0 0 auto", borderRadius: 3 }}
                          />
                        ) : (
                          <BookOpen size={18} />
                        )}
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

        {activeTab === "discover" && !showAllPublications && !normalizedQuery && (
          <LibraryDiscoverShelves
            publications={publications}
            editionsByPublication={catalogEditions}
            onOpenPublication={onOpenPublication}
            onViewAll={(subject) => {
              setShowAllPublications(true);
              onSelectSubject(subject ?? "All subjects");
            }}
          />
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
                {filteredPublications.map((book) => (
                  <button
                    key={book.id}
                    onClick={() => {
                      const bookEdition = catalogEditions[book.id]?.[0];
                      const start = bookEdition && (allNodes(bookEdition.content).find((node) => node.kind === "chapter") ?? bookEdition.content[0]);
                      if (bookEdition && start) onOpenPublication(book, bookEdition, start);
                      onQueryChange("");
                    }}
                  >
                    <BookOpen size={17} />
                    <span>
                      <strong>{book.title}</strong>
                      <small>{book.publisher} · {book.subjects.join(", ")}</small>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ))}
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
            {!searching && !searchError && !searchHits.length && !filteredPublications.length && (
              <p className="library-search-no-results">No publication or passage matches. Try another term or subject.</p>
            )}
            {searchHasMore && searchResultMode !== "publications" && (
              <button className="library-search-more" onClick={onLoadMoreSearch} disabled={searching}>
                {searching ? "Loading…" : "Show more passage results"}
              </button>
            )}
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
        ) : (
          <section aria-labelledby="library-results-heading" hidden={Boolean(normalizedQuery) || (activeTab === "discover" && !showAllPublications)}>
            <div className="library-section-heading">
              <h2 id="library-results-heading">
                {activeTab === "my-library"
                  ? "My Library"
                  : selectedSubject === "All subjects"
                    ? showAllPublications ? "All publications" : "Open textbooks and resources"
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
                  const coverTone = /chemistry/i.test(subject)
                    ? "tone-chemistry"
                    : /education|library science/i.test(subject)
                      ? "tone-education"
                      : /mathematics/i.test(subject)
                        ? "tone-mathematics"
                        : "tone-reference";
                  const publicationFormat = bookEdition.originalDocumentPath ? "Original PDF" : "Structured digital edition";
                  const isFav = favoriteIds.includes(book.id);
                  return (
                    <article className="library-book-card" key={book.id}>
                      <button
                        className="library-book-open"
                        onClick={() => onOpenPublication(book, bookEdition, startNode)}
                        aria-label={`Open ${book.title}, by ${authorLine || "author not listed"} · ${publicationFormat}`}
                      >
                        <div className="library-book-model">
                          <span className="library-book-pages" aria-hidden="true" />
                          <div className={`library-book-cover ${cover ? "has-cover-image" : `is-fallback ${coverTone}`}`}>
                            {cover ? (
                              <img src={libraryAssetUrl(cover.path)} alt="" loading="lazy" />
                            ) : (
                              <>
                                <span className="library-cover-subject">{subject}</span>
                                <span className="library-cover-rings" aria-hidden="true">
                                  <i />
                                  <i />
                                  <i />
                                </span>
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
                        <span className="library-book-format-label">{bookEdition.originalDocumentPath ? "PDF" : "Digital"}</span>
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
        )}

        <footer className="library-catalog-footer">
          <span>Publication records retain source, edition, and license details. Reading availability varies by edition.</span>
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
