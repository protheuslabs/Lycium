"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, ExternalLink } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import TopBar from "../TopBar/TopBar";
import LibrarySectionNavigation from "./LibrarySectionNavigation";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import { uniqueLibraryEditionOptions } from "./libraryEditionOptions";
import "./librarySubject.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");

export default function LibrarySubjectPage() {
  const [subject, setSubject] = useState("");
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [editionsByPublication, setEditionsByPublication] = useState<Record<string, LibraryEdition[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
      .then(async (groups) => {
        const records = [...new Map(groups.flat().map((record) => [record.id, record])).values()];
        const editionGroups = await libraryRepository.listEditionsForPublications(records.map((record) => record.id));
        if (!active) return;
        setPublications(records);
        setEditionsByPublication(editionGroups);
        document.title = `${requestedSubject} | Lycium Library`;
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Subject publications could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <div className="library-navigation-shell">
    <LibrarySectionNavigation />
    <div className="library-navigation-app">
    <div className="library-subject-page">
      <TopBar currentPage="library" />
      <main id="main-content" className="library-subject-main">
      <a className="library-subject-back" href={`${basePath}/library`}><ArrowLeft size={16} /> Back to Discover</a>
      <header className="library-subject-header"><p>LIBRARY SUBJECT</p><h1>{subject || "Browse subject"}</h1><span>{loading ? "Loading publications…" : `${publications.length} ${publications.length === 1 ? "publication" : "publications"}`}</span></header>
      {error ? <p className="library-subject-status" role="alert">{error}</p> : loading ? <div className="library-subject-skeleton" aria-hidden="true"><span /><span /><span /></div> : publications.length ? <div className="library-subject-grid">
        {publications.map((publication) => {
          const editions = editionsByPublication[publication.id] ?? [];
          const visibleEditionCount = uniqueLibraryEditionOptions(editions).length;
          const coverEdition = editions.find((edition) => edition.assets.some((asset) => asset.id === publication.coverAssetId));
          const cover = publication.coverAssetId ? coverEdition?.assets.find((asset) => asset.id === publication.coverAssetId) : undefined;
          return <article className="library-subject-book" key={publication.id}>
            <a className="library-subject-cover-link" href={`${basePath}/library/publication?publication=${encodeURIComponent(publication.id)}`} aria-label={`Open details for ${publication.title}`}>
              {cover ? <img className="library-subject-cover" src={libraryAssetUrl(cover.path)} alt={`${publication.title} cover`} /> : <div className="library-subject-cover library-subject-cover-fallback"><span>{subject}</span><strong>{publication.title}</strong><small>{publication.publisher}</small></div>}
            </a>
            <a className="library-subject-title" href={`${basePath}/library/publication?publication=${encodeURIComponent(publication.id)}`}>{publication.title}</a>
            <p>{publication.authors.join(", ") || publication.publisher}</p>
            <span className="library-subject-availability">{visibleEditionCount ? <><BookOpen size={13} /> {visibleEditionCount === 1 ? "1 edition" : `${visibleEditionCount} editions`}</> : "Details available"}</span>
          </article>;
        })}
      </div> : <section className="library-subject-empty"><BookOpen size={22} /><p>No publications are currently classified under {subject}.</p><span>Browse all publications to see the rest of the Library.</span><a href={`${basePath}/library?view=catalog`}>View all publications <ExternalLink size={14} /></a></section>}
      </main>
    </div>
    </div>
  </div>;
}
