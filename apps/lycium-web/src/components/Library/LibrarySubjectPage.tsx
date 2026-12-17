"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, LayoutGrid, List, Search } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import TopBar from "../TopBar/TopBar";
import LibrarySectionNavigation from "./LibrarySectionNavigation";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import { uniqueLibraryEditionOptions, publicationCoverAsset } from "./libraryEditionOptions";
import { LibraryCoverImage } from "./LibraryCoverImage";
import { publicationReadingAvailability, resolveEditionDocumentSource } from "./documentSourceResolver";
import { matchesLibraryPublication } from "./libraryPublicationSearch";
import "./librarySubject.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const PAGE_SIZE = 24;

export default function LibrarySubjectPage() {
  const [subject, setSubject] = useState("");
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [editionsByPublication, setEditionsByPublication] = useState<Record<string, LibraryEdition[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [sort, setSort] = useState<"title" | "author" | "published">("title");
  const [query, setQuery] = useState("");

  useEffect(() => {
    try { if (localStorage.getItem("lycium-library-catalog-view:v1") === "list") setView("list"); } catch { /* Optional preference. */ }
    setPreferencesLoaded(true);
  }, []);
  useEffect(() => {
    if (!preferencesLoaded) return;
    try { localStorage.setItem("lycium-library-catalog-view:v1", view); } catch { /* Optional preference. */ }
  }, [view, preferencesLoaded]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const requestedSubjects = [...new Set(params.getAll("subject").map((value) => value.trim()).filter(Boolean))];
    const requestedSubject = params.get("label")?.trim() || requestedSubjects.join(" · ");
    setSubject(requestedSubject);
    if (!requestedSubjects.length) {
      setError("Choose a subject from Library navigation.");
      setLoading(false);
      return () => { active = false; };
    }
    Promise.all(requestedSubjects.map((subject) => libraryRepository.listPublications({ subject })))
      .then((groups) => {
        const records = [...new Map(groups.flat().map((record) => [record.id, record])).values()];
        if (!active) return;
        setPublications(records.sort((a, b) => a.title.localeCompare(b.title)));
        document.title = `${requestedSubject} | Lycium Library`;
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Subject publications could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = publications.filter(book => matchesLibraryPublication(book, query)).sort((a, b) =>
    (sort === "author" ? (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "")
      : sort === "published" ? (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") : 0) || a.title.localeCompare(b.title));
  const visiblePublications = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  useEffect(() => {
    let active = true;
    const ids = visiblePublications.map(record => record.id);
    if (ids.length) libraryRepository.listEditionsForPublications(ids)
      .then(groups => { if (active) setEditionsByPublication(groups); })
      .catch(() => { if (active) setEditionsByPublication({}); });
    return () => { active = false; };
  }, [publications, page, query, sort]);

  return <div className="library-navigation-shell">
    <LibrarySectionNavigation />
    <div className="library-navigation-app">
    <div className="library-subject-page">
      <TopBar currentPage="library" />
      <main id="main-content" className="library-subject-main">
      <a className="library-subject-back" href={`${basePath}/library`}><ArrowLeft size={16} /> Back to Discover</a>
      <header className="library-subject-header"><div><p>LIBRARY SUBJECT</p><h1>{subject || "Browse subject"}</h1></div><span>{loading ? "Loading publications…" : `${filtered.length} ${filtered.length === 1 ? "publication" : "publications"}`}</span></header>
      <div className="library-subject-controls">
        <label><Search size={16}/><input aria-label="Search this subject" placeholder="Search this subject" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }}/></label>
        <select aria-label="Sort subject publications" value={sort} onChange={event => { setSort(event.target.value as typeof sort); setPage(0); }}><option value="title">Sort: Title</option><option value="author">Sort: Author</option><option value="published">Sort: Publication date</option></select>
        <div role="group" aria-label="View mode"><button aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={16}/></button><button aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={16}/></button></div>
      </div>
      {error ? <p className="library-subject-status" role="alert">{error}</p> : loading ? <div className="library-subject-skeleton" aria-hidden="true"><span /><span /><span /></div> : filtered.length ? <div className={`library-subject-grid${view === "list" ? " is-list" : ""}`}>
        {visiblePublications.map((publication) => {
          const editions = editionsByPublication[publication.id] ?? [];
          const visibleEditionCount = uniqueLibraryEditionOptions(editions).length;
          const cover = publicationCoverAsset(publication, editions);
          const availability = publicationReadingAvailability(editions);
          const source = editions.map(resolveEditionDocumentSource).find(item => item?.kind === "federated");
          return <article className="library-subject-book" key={publication.id}>
            <a className="library-subject-cover-link" href={`${basePath}/library/publication?publication=${encodeURIComponent(publication.id)}`} aria-label={`Open details for ${publication.title}`}>
              <LibraryCoverImage className="library-subject-cover" src={cover ? libraryAssetUrl(cover.path) : undefined} alt={`${publication.title} cover`} fallback={<div className="library-subject-cover library-subject-cover-fallback"><span>{subject}</span><strong>{publication.title}</strong><small>{publication.publisher}</small></div>} />
            </a>
            <a className="library-subject-title" href={`${basePath}/library/publication?publication=${encodeURIComponent(publication.id)}`}>{publication.title}</a>
            <p>{publication.authors.join(", ") || publication.publisher}</p>
            {view === "list" && <p className="library-subject-bibliography">
              {[publication.publisher, publication.publishedAt?.slice(0, 4), publication.subjects.join(", ")].filter(Boolean).join(" · ")}
            </p>}
            <span className="library-subject-availability"><BookOpen size={13} /> {!editions.length ? "Edition details pending" : availability}{visibleEditionCount > 1 ? ` · ${visibleEditionCount} editions` : ""}</span>
            {availability === "Read at source" && source && <a className="library-subject-source" href={source.url} target="_blank" rel="noopener noreferrer">Read at source <ExternalLink size={13} /></a>}
          </article>;
        })}
      </div> : <section className="library-subject-empty"><BookOpen size={22} />
        <p>{query.trim() ? "No publications match your search." : `No publications are currently classified under ${subject}.`}</p>
        {query.trim() ? <button type="button" onClick={() => { setQuery(""); setPage(0); }}>Clear search</button> : <>
          <span>Browse all publications to see the rest of the Library.</span><a href={`${basePath}/library?view=catalog`}>View all publications <ExternalLink size={14} /></a>
        </>}
      </section>}
      {filtered.length > PAGE_SIZE && <nav className="library-subject-pagination" aria-label="Subject pages">
        <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}><ArrowLeft size={15} /> Previous</button>
        <span aria-live="polite">Page {page + 1} of {Math.ceil(filtered.length / PAGE_SIZE)}</span>
        <button type="button" disabled={(page + 1) * PAGE_SIZE >= filtered.length} onClick={() => setPage(value => value + 1)}>Next <ArrowRight size={15} /></button>
      </nav>}
      </main>
    </div>
    </div>
  </div>;
}
