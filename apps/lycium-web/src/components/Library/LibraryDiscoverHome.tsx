"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Bookmark, BookOpen, Search } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import { LibraryBookInfoModal } from "./LibraryBookInfoModal";
import { loadFavoritePublicationIds, toggleFavoritePublication } from "./libraryPersonalStore";
import { loadLibraryCatalogManifest } from "./libraryCatalogManifest";
import { resolveEditionDocumentSource } from "./documentSourceResolver";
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
  { id: "business", label: "Business and economics", match: /business|economics|accounting|finance/i },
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
  const edition = (editions[publication.id] ?? []).find((item) => item.id === publication.editionIds[0]) ?? editions[publication.id]?.[0];
  return edition?.assets.find((asset) => asset.id === publication.coverAssetId);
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

function BookTile({ publication, editions, onOpen, progress, isFavorite, onToggleFavorite }: { publication: LibraryPublication; editions: EditionIndex; onOpen: () => void; progress?: number; isFavorite: boolean; onToggleFavorite: () => void }) {
  const cover = coverFor(publication, editions);
  const author = publication.authors.slice(0, 2).join(", ") || publication.publisher;
  return (
    <article className="library-discover-book">
      <button className="library-discover-book-open" type="button" onClick={onOpen} aria-label={`${progress !== undefined ? "Continue reading" : "Open details for"} ${publication.title}, by ${author}`}>
        <span className={`library-discover-cover ${cover ? "has-image" : "is-typographic"}`}>
          {cover ? <img src={libraryAssetUrl(cover.path)} alt="" loading="lazy" /> : <>
            <small>{publication.subjects[0] ?? "Open textbook"}</small>
            <strong>{publication.title}</strong>
            <span>{publication.publisher}</span>
          </>}
        </span>
        <strong className="library-discover-title">{publication.title}</strong>
        <span className="library-discover-author">{author}</span>
        {progress !== undefined && <span className="library-discover-progress" aria-label={`${progress}% read`}><span><span style={{ width: `${progress}%` }} /></span><small>{progress}% read</small></span>}
      </button>
      <button className="library-discover-save" type="button" aria-label={`${isFavorite ? "Remove" : "Save"} ${publication.title} ${isFavorite ? "from" : "to"} My Library`} aria-pressed={isFavorite} onClick={onToggleFavorite}>
        <Bookmark size={16} aria-hidden="true" />
      </button>
    </article>
  );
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
    const load = async () => {
      try {
        let books: LibraryPublication[];
        let editionsByPublication: EditionIndex;
        try {
          const remoteCatalog = await withCatalogLoadTimeout((async () => {
            const publications = await libraryRepository.listPublications();
            const publicationEditions = await libraryRepository.listEditionsForPublications(publications.map((book) => book.id));
            return { publications, publicationEditions };
          })());
          books = remoteCatalog.publications;
          editionsByPublication = remoteCatalog.publicationEditions;
        } catch {
          const manifest = await loadLibraryCatalogManifest();
          books = manifest.publications;
          editionsByPublication = manifest.editionsByPublication;
        }
        if (active) {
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
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : "The catalog could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const results = useMemo(() => publications.filter((book) =>
    !normalizedQuery || [book.title, book.subtitle, book.description, book.publisher, book.isbn,
      ...(book.externalIdentifiers ?? []).map((identifier) => identifier.value),
      ...(book.authors ?? []), ...(book.subjects ?? []), ...(book.tags ?? [])]
      .filter(Boolean).join(" ").toLowerCase().includes(normalizedQuery)), [normalizedQuery, publications]);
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
    .slice(0, 12)
    .map((item) => item.publication), [editions, publications]);
  const recentlyAddedForDiscover = useMemo(() => {
    const readingIds = new Set(readingShelf.map((item) => item.publication.id));
    return recentlyAdded.filter((book) => !readingIds.has(book.id));
  }, [readingShelf, recentlyAdded]);
  const uniqueSubjectShelves = useMemo(() => {
    const alreadyFeatured = new Set([
      ...readingShelf.map((item) => item.publication.id),
      ...recentlyAddedForDiscover.map((book) => book.id),
    ]);
    return shelves.flatMap((shelf) => {
      const matchingBooks = publications.filter((book) => shelf.match.test((book.subjects ?? []).join(" ")));
      const books = matchingBooks.filter((book) => !alreadyFeatured.has(book.id)).slice(0, 12);
      books.forEach((book) => alreadyFeatured.add(book.id));
      return books.length ? [{ shelf, matchingBooks, books }] : [];
    });
  }, [publications, readingShelf, recentlyAddedForDiscover]);
  const allBooksUrl = `${basePath}/library?view=catalog`;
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
    const section = findReadableNode(edition.content ?? []);
    if (section) params.set("section", section);
    if (source) {
      params.set("mode", "original");
      params.set("page", String(edition.content.find((node) => node.sourcePage)?.sourcePage ?? 1));
    } else if (section) {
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

        <label className="library-discover-search">
          <Search size={19} aria-hidden="true" />
          <span className="sr-only">Search publications</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search titles, authors, ISBNs, and subjects" />
          {query && <button type="button" onClick={() => setQuery("")}>Clear</button>}
        </label>

        {loading ? <div className="library-discover-loading" aria-live="polite">Loading publications…</div> : loadError ? (
          <div className="library-discover-empty" role="alert"><BookOpen size={22} /><strong>Library is temporarily unavailable</strong><span>{loadError}</span><a href={allBooksUrl}>Open the full Library</a></div>
        ) : normalizedQuery ? (
          <section className="library-discover-search-results" aria-live="polite">
            <div className="library-discover-section-heading"><div><span>SEARCH</span><h2>{results.length} matching {results.length === 1 ? "publication" : "publications"}</h2></div></div>
            {results.length ? <div className="library-discover-grid">{results.map((book) => <BookTile key={book.id} publication={book} editions={editions} isFavorite={favoriteIds.includes(book.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(book.id))} onOpen={() => setSelectedPublication(book)} />)}</div> : <p className="library-discover-empty-copy">No publications match that search. Try a title, author, or subject.</p>}
          </section>
        ) : (
          <>
            {readingShelf.length > 0 && <section className="library-discover-shelf" id="shelf-continue">
              <div className="library-discover-section-heading"><div><span>YOUR LIBRARY</span><h2>Continue reading</h2></div><a href={`${allBooksUrl}&tab=my-library`}>My Library <ArrowRight size={15} /></a></div>
              <div className="library-discover-row">{readingShelf.map((item) => <BookTile key={`${item.publication.id}:${item.edition.id}`} publication={item.publication} editions={editions} progress={item.progress} isFavorite={favoriteIds.includes(item.publication.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(item.publication.id))} onOpen={() => openBook(item.publication, item.edition)} />)}</div>
            </section>}
            {recentlyAddedForDiscover.length > 0 && <section className="library-discover-shelf" id="shelf-recently-added">
              <div className="library-discover-section-heading"><div><span>NEW TO THE LIBRARY</span><h2>Recently added</h2></div><a href={allBooksUrl}>View all <ArrowRight size={15} /></a></div>
              <div className="library-discover-row">{recentlyAddedForDiscover.map((book) => <BookTile key={book.id} publication={book} editions={editions} isFavorite={favoriteIds.includes(book.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(book.id))} onOpen={() => setSelectedPublication(book)} />)}</div>
            </section>}
            {uniqueSubjectShelves.map(({ shelf, matchingBooks, books }) => {
              return <section className="library-discover-shelf" id={`shelf-${shelf.id}`} key={shelf.id}>
                <div className="library-discover-section-heading"><div><span>EXPLORE BY SUBJECT</span><h2>{shelf.label}</h2></div><a href={subjectShelfUrl(shelf.label, shelf.match, matchingBooks)}>View all <ArrowRight size={15} /></a></div>
                <div className="library-discover-row">{books.map((book) => <BookTile key={book.id} publication={book} editions={editions} isFavorite={favoriteIds.includes(book.id)} onToggleFavorite={() => setFavoriteIds(toggleFavoritePublication(book.id))} onOpen={() => setSelectedPublication(book)} />)}</div>
              </section>;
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
