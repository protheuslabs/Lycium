"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Bookmark, BookOpen, Search } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import { LibraryBookInfoModal } from "./LibraryBookInfoModal";
import { LibraryPublicationActions } from "./LibraryPublicationActions";
import { loadFavoritePublicationIds, toggleFavoritePublication } from "./libraryPersonalStore";
import { loadLibraryCatalogManifest } from "./libraryCatalogManifest";
import { publicationReadingAvailability, resolveEditionDocumentSource } from "./documentSourceResolver";
import { preferredLibraryEdition, publicationCoverAsset } from "./libraryEditionOptions";
import { matchesLibraryPublication } from "./libraryPublicationSearch";
import { readSavedLibraryPosition, readingProgressPercent, type SavedLibraryPosition } from "./libraryReadingProgress";
import "./libraryDiscover.css";
import "./libraryCoverFallback.css";

type EditionIndex = Record<string, LibraryEdition[]>;
type ReadingShelfItem = { publication: LibraryPublication; edition: LibraryEdition; position: SavedLibraryPosition; progress: number };

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const CATALOG_LOAD_TIMEOUT_MS = 8_000;
const shelves = [
  { id: "mathematics", label: "Mathematics", match: /mathematics|math(?:ematics)?|statistics|algebra|calculus/i },
  { id: "science", label: "Natural sciences", match: /natural sciences|chemistry|physics|biology|ecology|earth science/i },
  { id: "computing", label: "Computer science", match: /computer science|programming|software engineering|data science/i },
  { id: "engineering", label: "Engineering and technology", match: /engineering|circuits|mechanics|technology|thermodynamics/i },
  { id: "business", label: "Business and economics", match: /business|economics|accounting|finance/i },
  { id: "health", label: "Health sciences", match: /health sciences|medicine|nursing|anatomy|public health|pharmacology/i },
  { id: "humanities", label: "Humanities and social sciences", match: /humanities|history|philosophy|literature|social sciences|psychology|political science/i },
];

function subjectShelfUrl(label: string, subjectPattern: RegExp, publications: LibraryPublication[]) {
  const subjects = [...new Set(publications.flatMap((publication) => publication.subjects ?? []).filter((subject) => subjectPattern.test(subject)))];
  if (!subjects.length) return `${basePath}/library?view=catalog`;
  const params = new URLSearchParams();
  subjects.forEach((subject) => params.append("subject", subject));
  params.set("label", label);
  return `${basePath}/library/subject?${params.toString()}`;
}

function coverFor(publication: LibraryPublication, editions: EditionIndex) {
  return publicationCoverAsset(publication, editions[publication.id] ?? []);
}

function hasContentNode(nodes: LibraryEdition["content"], targetId: string): boolean {
  return (nodes ?? []).some((node) => node.id === targetId || hasContentNode(node.children ?? [], targetId));
}

function readableSectionIds(nodes: LibraryEdition["content"]): string[] {
  return (nodes ?? []).flatMap((node) => [
    ...(node.contentPath || node.blocks?.length ? [node.id] : []),
    ...readableSectionIds(node.children ?? []),
  ]);
}

async function withCatalogLoadTimeout<T>(request: Promise<T>): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<T>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("Remote Library request timed out.")), CATALOG_LOAD_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function BookTile({ publication, editions, onOpen, onRead, progress, isFavorite, onToggleFavorite }: { publication: LibraryPublication; editions: EditionIndex; onOpen: () => void; onRead: () => void; progress?: number; isFavorite: boolean; onToggleFavorite: () => void }) {
  const cover = coverFor(publication, editions);
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const coverUrl = cover ? libraryAssetUrl(cover.path) : null;
  const showCover = Boolean(coverUrl && failedCover !== coverUrl);
  const author = publication.authors.slice(0, 2).join(", ") || publication.publisher;
  const availability = publicationReadingAvailability(editions[publication.id] ?? []);
  return (
    <article className="library-discover-book">
      <button className="library-discover-book-open" type="button" onClick={onOpen} aria-label={`${progress !== undefined ? "Continue reading" : "Open details for"} ${publication.title}, by ${author}`}>
        <span className={`library-discover-cover ${showCover ? "has-image" : "is-typographic"}`}>
          {showCover && coverUrl ? <img src={coverUrl} alt="" loading="lazy" onError={() => setFailedCover(coverUrl)} /> : <>
            <small>{publication.subjects[0] ?? "Open textbook"}</small>
            <strong>{publication.title}</strong>
            <span>{publication.publisher}</span>
          </>}
        </span>
        <strong className="library-discover-title">{publication.title}</strong>
        <span className="library-discover-author">{author}</span>
        <span className="library-discover-availability">{availability}</span>
        {progress !== undefined && <span className="library-discover-progress" aria-label={`${progress}% read`}><span><span style={{ width: `${progress}%` }} /></span><small>{progress}% read</small></span>}
      </button>
      <button className="library-discover-save" type="button" aria-label={`${isFavorite ? "Remove" : "Save"} ${publication.title} ${isFavorite ? "from" : "to"} My Library`} aria-pressed={isFavorite} onClick={onToggleFavorite}>
        <Bookmark size={16} aria-hidden="true" />
      </button>
      <div className="library-discover-actions">
        <LibraryPublicationActions publication={publication} edition={preferredLibraryEdition(publication, editions[publication.id] ?? [])} onRead={onRead}/>
      </div>
    </article>
  );
}

function Bookshelf({ id, title, href, linkLabel = "View all", children }: { id: string; title: string; href: string; linkLabel?: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const update = () => setEdges({ left: element.scrollLeft > 1, right: element.scrollLeft + element.clientWidth < element.scrollWidth - 1 });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });
    update();
    return () => { observer.disconnect(); element.removeEventListener("scroll", update); };
  }, [children]);
  const move = (direction: number) => row.current?.scrollBy({ left: direction * row.current.clientWidth * .8, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  return <section className="library-discover-shelf" id={id}>
    <div className="library-discover-section-heading"><h2>{title}</h2><div className="library-shelf-actions">
      {(edges.left || edges.right) && <><button type="button" aria-label={`Scroll ${title} left`} disabled={!edges.left} onClick={() => move(-1)}><ArrowLeft size={16}/></button><button type="button" aria-label={`Scroll ${title} right`} disabled={!edges.right} onClick={() => move(1)}><ArrowRight size={16}/></button></>}
      <a href={href}>{linkLabel} <ArrowRight size={15}/></a>
    </div></div>
    <div className="library-discover-row" ref={row}>{children}</div>
  </section>;
}

export default function LibraryDiscoverHome() {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [editions, setEditions] = useState<EditionIndex>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedPublication, setSelectedPublication] = useState<LibraryPublication | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [hasReadingProgress, setHasReadingProgress] = useState(false);
  const [readingShelf, setReadingShelf] = useState<ReadingShelfItem[]>([]);

  useEffect(() => setFavoriteIds(loadFavoritePublicationIds()), []);

  useEffect(() => {
    if (!selectedPublication) {
      setHasReadingProgress(false);
      return;
    }
    const savedEditions = editions[selectedPublication.id] ?? [];
    setHasReadingProgress(savedEditions.some((edition) => {
      try {
        return Boolean(localStorage.getItem(`lycium-library-position:v1:${selectedPublication.id}:${edition.id}`));
      } catch {
        return false;
      }
    }));
  }, [editions, selectedPublication]);

  useEffect(() => {
    let active = true;
    let hasData = false;
    let remoteResolved = false;
    const applyCatalog = (books: LibraryPublication[], editionsByPublication: EditionIndex) => {
      if (!active) return;
      hasData = true;
      setPublications(books.filter((book) => book.status === "published").sort((a, b) => a.title.localeCompare(b.title)));
      setEditions(editionsByPublication);
      const readingItems = books.flatMap((book) => (editionsByPublication[book.id] ?? []).flatMap((edition) => {
        let position: SavedLibraryPosition | null = null;
        try { position = readSavedLibraryPosition(localStorage.getItem(`lycium-library-position:v1:${book.id}:${edition.id}`)); } catch { /* Local reading history is optional. */ }
        if (!position) return [];
        const contentNodes = edition.content ?? [];
        const originalPdf = position.readingMode === "original" && position.sectionId === "__original_pdf__" && Boolean(resolveEditionDocumentSource(edition));
        if (!originalPdf && !hasContentNode(contentNodes, position.sectionId)) return [];
        const sections = readableSectionIds(contentNodes);
        return [{ publication: book, edition, position, progress: readingProgressPercent(position, sections, edition.importReport.sourcePageCount) }];
      }));
      readingItems.sort((a, b) => Date.parse(b.position.updatedAt ?? "") - Date.parse(a.position.updatedAt ?? ""));
      setReadingShelf(readingItems.slice(0, 8));
      setLoadError("");
      setLoading(false);
    };

    void loadLibraryCatalogManifest()
      .then((manifest) => {
        if (active && !remoteResolved) applyCatalog(manifest.publications, manifest.editionsByPublication);
      })
      .catch(() => { /* The remote catalog remains an independent source. */ });

    void withCatalogLoadTimeout((async () => {
      const books = await libraryRepository.listPublications();
      const editionIndex = await libraryRepository.listEditionsForPublications(books.map((book) => book.id));
      return { books, editionIndex };
    })())
      .then(({ books, editionIndex }) => {
        remoteResolved = true;
        applyCatalog(books, editionIndex);
      })
      .catch((error: unknown) => {
        if (active && !hasData) setLoadError(error instanceof Error ? error.message : "The catalog could not be loaded.");
      })
      .finally(() => {
        if (active && !hasData) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const results = useMemo(() => publications.filter(book => matchesLibraryPublication(book, normalizedQuery)), [normalizedQuery, publications]);
  const recentlyAdded = useMemo(() => publications
    .map((publication) => {
      const editionTimes = (editions[publication.id] ?? []).map((edition) => {
        const timestamp = edition.importedAt ?? edition.publishedAt;
        return timestamp ? Date.parse(timestamp) : Number.NaN;
      });
      const publicationTime = publication.publishedAt ? Date.parse(publication.publishedAt) : Number.NaN;
      const time = Math.max(...[...editionTimes, publicationTime].filter(Number.isFinite));
      return { publication, time };
    })
    .filter((item) => Number.isFinite(item.time))
    .sort((a, b) => b.time - a.time)
    .slice(0, 6)
    .map((item) => item.publication), [editions, publications]);
  const recentlyAddedForDiscover = useMemo(() => {
    const readingIds = new Set(readingShelf.map((item) => item.publication.id));
    return recentlyAdded.filter((book) => !readingIds.has(book.id));
  }, [readingShelf, recentlyAdded]);
  const uniqueSubjectShelves = useMemo(() => {
    const featured = new Set([...readingShelf.map(item => item.publication.id), ...recentlyAddedForDiscover.map(book => book.id)]);
    return shelves.flatMap((shelf) => {
      const matchingBooks = publications.filter((book) => shelf.match.test((book.subjects ?? []).join(" ")));
      const books = matchingBooks.filter(book => !featured.has(book.id)).slice(0, 12);
      books.forEach(book => featured.add(book.id));
      return books.length ? [{ shelf, matchingBooks, books }] : [];
    });
  }, [publications, readingShelf, recentlyAddedForDiscover]);
  const allBooksUrl = `${basePath}/library?view=catalog`;
  const readBook = (book: LibraryPublication) => {
    const edition = preferredLibraryEdition(book, editions[book.id] ?? []);
    if (edition) openBook(book, edition);
    else setSelectedPublication(book);
  };
  const openBook = (book: LibraryPublication, edition: LibraryEdition) => {
    const source = resolveEditionDocumentSource(edition);
    if (source?.kind === "federated") {
      window.open(source.url, "_blank", "noopener,noreferrer");
      return;
    }
    const findReadableNode = (nodes: LibraryEdition["content"]): string | undefined => {
      for (const node of nodes) {
        if (node.contentPath || node.blocks?.length) return node.id;
        const child = findReadableNode(node.children ?? []);
        if (child) return child;
      }
      return undefined;
    };
    const params = new URLSearchParams({ view: "catalog", book: book.id, edition: edition.id });
    let saved: SavedLibraryPosition | null = null;
    try { saved = readSavedLibraryPosition(localStorage.getItem(`lycium-library-position:v1:${book.id}:${edition.id}`)); } catch { /* Optional local progress. */ }
    const section = findReadableNode(edition.content ?? []);
    if (saved) {
      params.set("section", saved.sectionId);
      if (saved.readingMode) params.set("mode", saved.readingMode);
      if (saved.pageNumber) params.set("page", String(saved.pageNumber));
    } else if (section) params.set("section", section);
    if (!saved && source) {
      params.set("mode", "original");
      params.set("page", String(edition.content.find((node) => node.sourcePage)?.sourcePage ?? 1));
    } else if (!saved && section) {
      params.set("mode", "normalized");
    }
    window.location.href = `${basePath}/library?${params.toString()}`;
  };

  return (
    <main className="library-discover-layout" id="main-content">
      <div className="library-discover-main">
        <header className="library-discover-heading" id="discover">
          <div>
            <span className="library-discover-kicker">LYCIUM LIBRARY</span>
            <h1>Discover open textbooks</h1>
            <p>Academic books you can read, search, and use in your learning.</p>
          </div>
          <a className="library-discover-all-link" href={allBooksUrl}>All publications <ArrowRight size={16} /></a>
        </header>

        <form className="library-discover-search" onSubmit={event => {
          event.preventDefault();
          if (query.trim()) window.location.href = `${allBooksUrl}&q=${encodeURIComponent(query.trim())}`;
        }}>
          <Search size={19} aria-hidden="true" />
          <input aria-label="Search publications and passages" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search titles, authors, ISBNs, and subjects" />
          {query && <button type="button" onClick={() => setQuery("")}>Clear</button>}
          <button type="submit" disabled={!query.trim()}>Search</button>
        </form>

        {loading ? <div className="library-discover-loading" role="status" aria-label="Loading publications">
          <span className="sr-only">Loading publications…</span>
          <div className="library-discover-skeleton-row" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <div key={index}><span/><i/><i/></div>)}</div>
        </div> : loadError ? (
          <div className="library-discover-empty" role="alert"><BookOpen size={22} /><strong>Library is temporarily unavailable</strong><span>{loadError}</span><a href={allBooksUrl}>Open the full Library</a></div>
        ) : normalizedQuery ? (
          <section className="library-discover-search-results" aria-live="polite">
            <div className="library-discover-section-heading"><div><span>SEARCH</span><h2>{results.length} matching {results.length === 1 ? "publication" : "publications"}</h2></div>
              <a className="library-discover-all-link" href={`${allBooksUrl}&q=${encodeURIComponent(query.trim())}`}>Search all results and passages <ArrowRight size={15}/></a>
            </div>
            {results.length ? <div className="library-discover-grid">{results.map((book) => <BookTile onRead={() => readBook(book)} key={book.id} publication={book} editions={editions} isFavorite={favoriteIds.includes(book.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(book.id))} onOpen={() => setSelectedPublication(book)} />)}</div> : <p className="library-discover-empty-copy">No publications match that search. Try a title, author, or subject.</p>}
          </section>
        ) : (
          <>
            {readingShelf.length > 0 && <Bookshelf id="shelf-continue" title="Continue reading" href={`${allBooksUrl}&tab=my-library`} linkLabel="My Library">
              {readingShelf.map((item) => <BookTile onRead={() => openBook(item.publication, item.edition)} key={item.publication.id + ":" + item.edition.id} publication={item.publication} editions={editions} progress={item.progress} isFavorite={favoriteIds.includes(item.publication.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(item.publication.id))} onOpen={() => openBook(item.publication, item.edition)} />)}
            </Bookshelf>}
            {recentlyAddedForDiscover.length > 0 && <Bookshelf id="shelf-recently-added" title="Recently added" href={allBooksUrl}>
              {recentlyAddedForDiscover.map((book) => <BookTile onRead={() => readBook(book)} key={book.id} publication={book} editions={editions} isFavorite={favoriteIds.includes(book.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(book.id))} onOpen={() => setSelectedPublication(book)} />)}
            </Bookshelf>}
            {uniqueSubjectShelves.map(({ shelf, matchingBooks, books }) => {
              return <Bookshelf id={`shelf-${shelf.id}`} key={shelf.id} title={shelf.label} href={subjectShelfUrl(shelf.label, shelf.match, matchingBooks)}>
                {books.map((book) => <BookTile onRead={() => readBook(book)} key={book.id} publication={book} editions={editions} isFavorite={favoriteIds.includes(book.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(book.id))} onOpen={() => setSelectedPublication(book)} />)}
              </Bookshelf>;
            })}
          </>
        )}
      </div>
      {selectedPublication && <LibraryBookInfoModal
        key={selectedPublication.id}
        publication={selectedPublication}
        editions={editions[selectedPublication.id] ?? []}
        isFavorite={favoriteIds.includes(selectedPublication.id)}
        hasReadingProgress={hasReadingProgress}
        onToggleFavorite={(publicationId) => setFavoriteIds(toggleFavoritePublication(publicationId))}
        onRead={openBook}
        onClose={() => setSelectedPublication(null)}
      />}
    </main>
  );
}
