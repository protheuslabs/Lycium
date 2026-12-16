"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Check, Copy, ExternalLink, Heart, Share2 } from "lucide-react";
import type { LibraryContentNode, LibraryEdition, LibraryPublication } from "@lycium/contracts";
import TopBar from "../TopBar/TopBar";
import LibrarySectionNavigation from "./LibrarySectionNavigation";
import { LibraryCoverImage } from "./LibraryCoverImage";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import { loadFavoritePublicationIds, toggleFavoritePublication } from "./libraryPersonalStore";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { getLibraryEditionOptionLabel, uniqueLibraryEditionOptions, publicationCoverAsset } from "./libraryEditionOptions";
import { readSavedLibraryPosition, type SavedLibraryPosition } from "./libraryReadingProgress";
import "./libraryPublicationDetail.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");

function flattenNodes(nodes: LibraryContentNode[]): LibraryContentNode[] {
  return nodes.flatMap((node) => [node, ...flattenNodes(node.children ?? [])]);
}

function formatDate(value?: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" }).format(date);
}

export default function LibraryPublicationDetailPage() {
  const [publication, setPublication] = useState<LibraryPublication | null>(null);
  const [editions, setEditions] = useState<LibraryEdition[]>([]);
  const [related, setRelated] = useState<LibraryPublication[]>([]);
  const [editionId, setEditionId] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [savedPosition, setSavedPosition] = useState<SavedLibraryPosition | null>(null);

  useEffect(() => {
    let active = true;
    const publicationId = new URLSearchParams(window.location.search).get("publication");
    if (!publicationId) {
      setError("This publication link is missing its publication ID.");
      setLoading(false);
      return () => { active = false; };
    }
    Promise.all([libraryRepository.getPublication(publicationId), libraryRepository.listEditions(publicationId)])
      .then(([record, records]) => {
        if (!active) return;
        if (!record || record.status === "draft" || record.status === "restricted") {
          setError("This publication is not available in the public Library.");
          return;
        }
        const publishedEditions = records.filter((edition) => edition.status === undefined || edition.status === "published");
        setPublication(record);
        setEditions(publishedEditions);
        const requestedEdition = new URLSearchParams(window.location.search).get("edition");
        setEditionId(publishedEditions.find(item => item.id === requestedEdition)?.id ?? publishedEditions[0]?.id ?? "");
        setFavorite(loadFavoritePublicationIds().includes(record.id));
        document.title = `${record.title} | Lycium Library`;
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Publication details could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const edition = editions.find((item) => item.id === editionId) ?? editions[0];
  useEffect(() => {
    if (!publication) return;
    let active = true;
    const subjects = new Set(publication.subjects.map(subject => subject.toLocaleLowerCase()));
    if (!subjects.size) { setRelated([]); return; }
    void Promise.all(publication.subjects.map(subject => libraryRepository.listPublications({ subject }))).then(groups => {
      if (!active) return;
      const records = [...new Map(groups.flat().map(item => [item.id, item])).values()];
      const matches = records.filter(item => item.id !== publication.id && (item.status === undefined || item.status === "published"))
        .map(item => ({ item, overlap: item.subjects.filter(subject => subjects.has(subject.toLocaleLowerCase())).length }))
        .filter(match => match.overlap > 0)
        .sort((a, b) => b.overlap - a.overlap || a.item.title.localeCompare(b.item.title))
        .slice(0, 6);
      setRelated(matches.map(match => match.item));
    }).catch(() => { if (active) setRelated([]); });
    return () => { active = false; };
  }, [publication]);
  useEffect(() => {
    if (!publication || !edition) { setSavedPosition(null); return; }
    try {
      setSavedPosition(readSavedLibraryPosition(localStorage.getItem(`lycium-library-position:v1:${publication.id}:${edition.id}`)));
    } catch { setSavedPosition(null); }
  }, [publication, edition]);
  const documentSource = edition ? resolveEditionDocumentSource(edition) : null;
  const normalizedAvailable = Boolean(edition && hasNormalizedContent(edition));
  const coverAsset = publication ? publicationCoverAsset(publication, editions) : undefined;
  const coverUrl = coverAsset ? libraryAssetUrl(coverAsset.path) : "";
  const contents = useMemo(() => flattenNodes(edition?.content ?? []), [edition]);
  const editionOptions = useMemo(() => uniqueLibraryEditionOptions(editions), [editions]);
  const selectEdition = (id: string) => {
    setEditionId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("edition", id);
    window.history.replaceState(window.history.state, "", url);
  };
  const pageCount = edition?.importReport.sourcePageCount;
  const formats = [
    ...(normalizedAvailable ? ["Digital text"] : []),
    ...(documentSource ? [documentSource.kind === "federated" ? "Read at source" : "PDF"] : []),
    ...(edition?.externalSource?.format === "epub" ? ["EPUB"] : []),
  ];

  const readPublication = (node?: LibraryContentNode) => {
    if (!publication || !edition) return;
    if (documentSource?.kind === "federated" && !normalizedAvailable) {
      const page = node?.sourcePage;
      window.open(page && documentSource.format === "pdf" ? `${documentSource.url.split("#", 1)[0]}#page=${page}` : documentSource.url, "_blank", "noopener,noreferrer");
      return;
    }
    const resume = !node ? savedPosition : null;
    const mode = resume?.readingMode === "original" && documentSource ? "pdf" : resume?.readingMode === "normalized" && normalizedAvailable ? "normalized" : normalizedAvailable ? "normalized" : "pdf";
    const params = new URLSearchParams({ view: "catalog", book: publication.id, edition: edition.id, mode });
    if (node) {
      if (mode === "pdf" && node.sourcePage) {
        params.set("section", "__original_pdf__");
        params.set("page", String(node.sourcePage));
      } else params.set("section", node.id);
    }
    else if (resume) {
      params.set("section", resume.sectionId);
      if (mode === "pdf" && resume.pageNumber) params.set("page", String(resume.pageNumber));
    }
    window.location.href = `${basePath}/library?${params.toString()}`;
  };

  const toggleSaved = () => {
    if (!publication) return;
    const next = toggleFavoritePublication(publication.id);
    setFavorite(next.includes(publication.id));
    setNotice(next.includes(publication.id) ? "Saved to My Library." : "Removed from My Library.");
  };

  const copyCitation = async () => {
    if (!publication) return;
    const date = edition?.publishedAt ?? publication.publishedAt;
    const year = date?.match(/^\d{4}/)?.[0] ?? date;
    const authors = publication.authors.join(", ") || publication.editors?.join(", ") || publication.publisher;
    const title = `${publication.title}${publication.subtitle ? `: ${publication.subtitle}` : ""}`;
    const citation = `${authors}. ${title}${edition?.version ? ` (${edition.version})` : ""}. ${publication.publisher}${year ? `, ${year}` : ""}. ${publication.sourceUrl}`;
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
      setNotice("Citation copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice("Clipboard access is unavailable in this browser.");
    }
  };

  const sharePublication = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: publication?.title, url: window.location.href });
        return;
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
    }
    {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setNotice("Publication link copied.");
      } catch {
        setNotice("Sharing is unavailable in this browser.");
      }
    }
  };

  return (
    <div className="library-navigation-shell">
      <LibrarySectionNavigation />
      <div className="library-navigation-app">
      <div className="library-publication-page">
      <TopBar currentPage="library" />
      <main id="main-content" className="library-publication-main">
        <a className="library-publication-back" href={`${basePath}/library`}><ArrowLeft size={16} /> Back to Library</a>
        {loading ? (
          <section className="library-publication-loading" aria-label="Loading publication details" aria-busy="true">
            <div className="library-publication-loading-hero">
              <div className="library-publication-loading-cover" />
              <div className="library-publication-loading-summary">
                <span className="library-publication-skeleton library-publication-skeleton-subject" />
                <span className="library-publication-skeleton library-publication-skeleton-title" />
                <span className="library-publication-skeleton library-publication-skeleton-title-short" />
                <span className="library-publication-skeleton library-publication-skeleton-byline" />
                <span className="library-publication-skeleton library-publication-skeleton-description" />
                <span className="library-publication-skeleton library-publication-skeleton-description-short" />
                <div className="library-publication-loading-actions">
                  <span className="library-publication-skeleton" />
                  <span className="library-publication-skeleton" />
                </div>
              </div>
            </div>
            <div className="library-publication-loading-columns">
              <div className="library-publication-loading-metadata">
                {Array.from({ length: 6 }, (_, index) => <span key={index} className="library-publication-skeleton" />)}
              </div>
              <div className="library-publication-skeleton library-publication-loading-edition" />
            </div>
          </section>
        ) : error ? (
          <section className="library-publication-message" role="status">
            <h1>Publication unavailable</h1><p>{error}</p>
            <a href={`${basePath}/library`}>Return to Library</a>
          </section>
        ) : publication ? (
          <>
            <section className="library-publication-hero" aria-labelledby="publication-title">
              <div className="library-publication-cover-wrap">
                <LibraryCoverImage className="library-publication-cover" src={coverUrl} alt={`${publication.title} cover`} lazy={false} fallback={
                  <div className="library-publication-cover library-publication-cover-fallback">
                    <span>{publication.subjects[0] ?? "Library"}</span><strong>{publication.title}</strong><small>{publication.publisher}</small>
                  </div>
                } />
                {coverAsset && <details className="library-cover-credit">
                  <summary>Cover credit</summary>
                  <p>{coverAsset.attribution}</p>
                  {coverAsset.license.url && <a href={coverAsset.license.url} target="_blank" rel="noreferrer">{coverAsset.license.name} <ExternalLink size={12}/></a>}
                </details>}
              </div>
              <div className="library-publication-summary">
                <div className="library-publication-subjects">{publication.subjects.join(" · ")}</div>
                <h1 id="publication-title">{publication.title}</h1>
                {publication.subtitle && <p className="library-publication-subtitle">{publication.subtitle}</p>}
                <p className="library-publication-authors">{publication.authors.join(", ")}{publication.editors?.length ? ` · Edited by ${publication.editors.join(", ")}` : ""}</p>
                <p className="library-publication-byline">{publication.publisher}{publication.publishedAt ? ` · ${formatDate(publication.publishedAt)}` : ""}</p>
                {publication.description && <p className="library-publication-description">{publication.description}</p>}
                <div className="library-publication-actions">
                  {edition && (normalizedAvailable || documentSource) && (
                    <button className="library-publication-primary" type="button" onClick={() => readPublication()}>
                      {documentSource?.kind === "federated" && !normalizedAvailable ? <ExternalLink size={16} /> : <BookOpen size={16} />}
                      {documentSource?.kind === "federated" && !normalizedAvailable ? "Read at source" : savedPosition ? "Continue reading" : normalizedAvailable ? "Read in Lycium" : "Read book"}
                    </button>
                  )}
                  <button className="library-publication-secondary" type="button" aria-pressed={favorite} onClick={toggleSaved}>
                    <Heart size={16} fill={favorite ? "currentColor" : "none"} /> {favorite ? "Saved" : "Save to My Library"}
                  </button>
                  <a className="library-publication-secondary library-collection-link" href={`${basePath}/library/collections?publication=${encodeURIComponent(publication.id)}`}>
                    Add to a collection
                  </a>
                  <button className="library-publication-icon-action" type="button" onClick={copyCitation} aria-label="Copy citation" title="Copy citation">
                    {copied ? <Check size={17} /> : <Copy size={17} />}
                  </button>
                  <button className="library-publication-icon-action" type="button" onClick={sharePublication} aria-label="Share publication" title="Share publication"><Share2 size={17} /></button>
                </div>
                {notice && <p className="library-publication-notice" role="status">{notice}</p>}
              </div>
            </section>

            <div className="library-publication-columns">
              <section className="library-publication-section">
                <h2>About this publication</h2>
                <dl className="library-publication-metadata">
                  {publication.publicationType && <div><dt>Type</dt><dd>{publication.publicationType}</dd></div>}
                  {publication.academicLevel && <div><dt>Academic level</dt><dd>{publication.academicLevel}</dd></div>}
                  <div><dt>Language</dt><dd>{publication.language}</dd></div>
                  {typeof pageCount === "number" && pageCount > 0 && <div><dt>Pages</dt><dd>{pageCount}</dd></div>}
                  {publication.isbn && <div><dt>ISBN</dt><dd>{publication.isbn}</dd></div>}
                  {publication.externalIdentifiers?.map((identifier) => <div key={`${identifier.scheme}:${identifier.value}`}><dt>{identifier.scheme.toUpperCase()}</dt><dd>{identifier.value}</dd></div>)}
                  <div><dt>Availability</dt><dd>{formats.length ? formats.join(" · ") : "No readable edition currently available"}</dd></div>
                  <div><dt>License</dt><dd>{publication.license.url ? <a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name} <ExternalLink size={12} /></a> : publication.license.name}</dd></div>
                  <div><dt>Original record</dt><dd><a href={publication.sourceUrl} target="_blank" rel="noreferrer">View source <ExternalLink size={12} /></a></dd></div>
                </dl>
                <p className="library-publication-attribution">{publication.license.attribution}</p>
              </section>

              <section className="library-publication-section library-publication-editions">
                <div className="library-publication-section-heading"><h2>Available editions</h2>{editionOptions.length > 1 && <label>Edition <select value={edition?.id ?? ""} onChange={(event) => selectEdition(event.target.value)}>{editionOptions.map((item) => <option key={item.id} value={item.id}>{getLibraryEditionOptionLabel(item)}</option>)}</select></label>}</div>
                {edition ? <div className="library-edition-card">
                  <strong>{edition.version}</strong>
                  <span>{formatDate(edition.publishedAt) ?? "Publication date not listed"} · {edition.language}{edition.academicLevel ? ` · ${edition.academicLevel}` : ""}</span>
                  {edition.externalSource?.provider && <span>Document provider: {edition.externalSource.provider}</span>}
                  {documentSource?.kind === "federated" && <a href={documentSource.url} target="_blank" rel="noreferrer">Open authorized source <ExternalLink size={13} /></a>}
                </div> : <p>No published edition is currently available.</p>}
              </section>
            </div>

            {contents.length > 0 && <section className="library-publication-section library-publication-toc">
              <h2>Table of contents</h2>
              <ol>{contents.map((node) => <li key={node.id} className={`toc-${node.kind}`}>
                {node.kind === "chapter" || node.kind === "section" || node.kind === "subsection" ? <button type="button" onClick={() => readPublication(node)}>{node.title}{node.sourcePage ? <span>p. {node.sourcePage}</span> : null}</button> : <span>{node.title}</span>}
              </li>)}</ol>
            </section>}
            {related.length > 0 && <section className="library-publication-section" aria-labelledby="related-publications-heading">
              <h2 id="related-publications-heading">Related publications</h2>
              <ul className="library-related-publications">{related.map(item => <li key={item.id}>
                <a href={`${basePath}/library/publication?publication=${encodeURIComponent(item.id)}`}>
                  <strong>{item.title}</strong><span>{item.authors.join(", ") || item.publisher}</span>
                </a>
              </li>)}</ul>
            </section>}
          </>
        ) : null}
      </main>
      </div>
    </div>
    </div>
  );
}
