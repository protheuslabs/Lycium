"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import { LibraryBookInfoModal } from "./LibraryBookInfoModal";
import { loadFavoritePublicationIds, toggleFavoritePublication } from "./libraryPersonalStore";
import { loadLibraryCatalogManifest } from "./libraryCatalogManifest";
import { resolveEditionDocumentSource } from "./documentSourceResolver";
import "./libraryDiscover.css";
import "./libraryCoverFallback.css";

type EditionIndex = Record<string, LibraryEdition[]>;

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const shelves = [
  { id: "mathematics", label: "Mathematics", match: /mathematics|math(?:ematics)?|statistics|algebra|calculus/i },
  { id: "science", label: "Natural sciences", match: /natural sciences|chemistry|physics|biology|ecology|earth science/i },
  { id: "computing", label: "Computer science", match: /computer science|programming|software engineering|data science/i },
  { id: "business", label: "Business and economics", match: /business|economics|accounting|finance/i },
  { id: "humanities", label: "Humanities and social sciences", match: /humanities|history|philosophy|literature|social sciences|psychology|political science/i },
];

function publicationSubjects(publication: LibraryPublication) {
  return [...(publication.subjects ?? []), ...(publication.tags ?? [])].join(" ");
}

function coverFor(publication: LibraryPublication, editions: EditionIndex) {
  const edition = (editions[publication.id] ?? []).find((item) => item.id === publication.editionIds[0]) ?? editions[publication.id]?.[0];
  return edition?.assets.find((asset) => asset.id === publication.coverAssetId);
}

function BookTile({ publication, editions, onOpen }: { publication: LibraryPublication; editions: EditionIndex; onOpen: () => void }) {
  const cover = coverFor(publication, editions);
  const author = publication.authors.slice(0, 2).join(", ") || publication.publisher;
  return (
    <button className="library-discover-book" type="button" onClick={onOpen} aria-label={`Open ${publication.title}, by ${author}`}>
      <span className={`library-discover-cover ${cover ? "has-image" : "is-typographic"}`}>
        {cover ? <img src={libraryAssetUrl(cover.path)} alt="" loading="lazy" /> : <>
          <small>{publication.subjects[0] ?? "Open textbook"}</small>
          <strong>{publication.title}</strong>
          <span>{publication.publisher}</span>
        </>}
      </span>
      <strong className="library-discover-title">{publication.title}</strong>
      <span className="library-discover-author">{author}</span>
    </button>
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
          books = await libraryRepository.listPublications();
          editionsByPublication = await libraryRepository.listEditionsForPublications(books.map((book) => book.id));
        } catch {
          const manifest = await loadLibraryCatalogManifest();
          books = manifest.publications;
          editionsByPublication = manifest.editionsByPublication;
        }
        if (active) {
          setPublications(books.filter((book) => book.status === "published").sort((a, b) => a.title.localeCompare(b.title)));
          setEditions(editionsByPublication);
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
    !normalizedQuery || [book.title, book.subtitle, book.publisher, ...(book.authors ?? []), ...(book.subjects ?? []), ...(book.tags ?? [])]
      .filter(Boolean).join(" ").toLowerCase().includes(normalizedQuery)), [normalizedQuery, publications]);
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
      <aside className="library-discover-nav" aria-label="Library navigation">
        <div className="library-discover-nav-title">Library</div>
        <a className="is-active" href="#discover">Discover</a>
        <a href={allBooksUrl}>All publications</a>
        <a href={`${allBooksUrl}&tab=my-library`}>My Library</a>
        <a href={`${allBooksUrl}&tab=bookmarks`}>Bookmarks</a>
        <div className="library-discover-nav-title">Browse subjects</div>
        {shelves.map((shelf) => <a key={shelf.id} href={`#shelf-${shelf.id}`}>{shelf.label}</a>)}
      </aside>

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
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search titles, authors, publishers, and subjects" />
          {query && <button type="button" onClick={() => setQuery("")}>Clear</button>}
        </label>

        {loading ? <div className="library-discover-loading" aria-live="polite">Loading publications…</div> : loadError ? (
          <div className="library-discover-empty" role="alert"><BookOpen size={22} /><strong>Library is temporarily unavailable</strong><span>{loadError}</span><a href={allBooksUrl}>Open the full Library</a></div>
        ) : normalizedQuery ? (
          <section className="library-discover-search-results" aria-live="polite">
            <div className="library-discover-section-heading"><div><span>SEARCH</span><h2>{results.length} matching {results.length === 1 ? "publication" : "publications"}</h2></div></div>
            {results.length ? <div className="library-discover-grid">{results.map((book) => <BookTile key={book.id} publication={book} editions={editions} onOpen={() => setSelectedPublication(book)} />)}</div> : <p className="library-discover-empty-copy">No publications match that search. Try a title, author, or subject.</p>}
          </section>
        ) : (
          <>
            {shelves.map((shelf) => {
              const books = publications.filter((book) => shelf.match.test(publicationSubjects(book))).slice(0, 12);
              if (!books.length) return null;
              return <section className="library-discover-shelf" id={`shelf-${shelf.id}`} key={shelf.id}>
                <div className="library-discover-section-heading"><div><span>EXPLORE BY SUBJECT</span><h2>{shelf.label}</h2></div><a href={allBooksUrl}>View all <ArrowRight size={15} /></a></div>
                <div className="library-discover-row">{books.map((book) => <BookTile key={book.id} publication={book} editions={editions} onOpen={() => setSelectedPublication(book)} />)}</div>
              </section>;
            })}
            <section className="library-discover-shelf" id="shelf-recent">
              <div className="library-discover-section-heading"><div><span>THE COLLECTION</span><h2>All open textbooks</h2></div><a href={allBooksUrl}>Browse all {publications.length} <ArrowRight size={15} /></a></div>
              <div className="library-discover-grid">{publications.slice(0, 10).map((book) => <BookTile key={book.id} publication={book} editions={editions} onOpen={() => setSelectedPublication(book)} />)}</div>
            </section>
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
