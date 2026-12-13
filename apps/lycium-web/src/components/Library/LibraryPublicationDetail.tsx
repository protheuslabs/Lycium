"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Check, ExternalLink, Heart, Share2 } from "lucide-react";
import type { LibraryContentNode, LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { browserPathForRoute } from "../../utils/courseRouting";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { libraryAssetUrl } from "./libraryRepository";
import styles from "./libraryPublicationDetail.module.css";

function flattenNodes(nodes: LibraryContentNode[]): LibraryContentNode[] {
  return nodes.flatMap(node => [node, ...flattenNodes(node.children ?? [])]);
}

export function LibraryPublicationDetail({
  publication,
  editions,
  isFavorite,
  hasReadingProgress,
  onToggleFavorite,
  onRead,
}: {
  publication: LibraryPublication | null;
  editions: LibraryEdition[];
  isFavorite: boolean;
  hasReadingProgress: boolean;
  onToggleFavorite: (publicationId: string) => void;
  onRead: (publication: LibraryPublication, edition: LibraryEdition, node?: LibraryContentNode) => void;
}) {
  const [selectedEditionId, setSelectedEditionId] = useState(editions[0]?.id ?? "");
  const [linkCopied, setLinkCopied] = useState(false);
  const edition = editions.find(item => item.id === selectedEditionId) ?? editions[0];
  const documentSource = edition ? resolveEditionDocumentSource(edition) : null;
  const cover = edition && publication?.coverAssetId
    ? edition.assets.find(asset => asset.id === publication.coverAssetId)
    : undefined;
  const outline = useMemo(() => {
    if (!edition) return [];
    const nodes = flattenNodes(edition.content ?? []);
    return nodes.filter(node => node.title !== "Original textbook" && (node.kind === "chapter" || node.kind === "section" || node.children?.length));
  }, [edition]);

  if (!publication) {
    return (
      <main id="main-content" className={styles.page}>
        <a className={styles.backLink} href={browserPathForRoute("/library")}><ArrowLeft size={16} /> Back to Library</a>
        <section className={styles.notFound}>
          <h1>Publication not found</h1>
          <p>This publication is not available in the current Library catalog.</p>
        </section>
      </main>
    );
  }

  const pageCount = edition?.importReport.sourcePageCount;
  const formatLabels = [
    ...(edition && hasNormalizedContent(edition) ? ["Digital text"] : []),
    ...(documentSource ? [documentSource.format.toUpperCase()] : []),
  ];

  return (
    <main id="main-content" className={styles.page}>
      <a className={styles.backLink} href={browserPathForRoute("/library")}><ArrowLeft size={16} /> Back to Library</a>
      <article className={styles.detail}>
        <div className={styles.coverColumn}>
          <div className={`${styles.cover} ${cover ? styles.hasCover : styles.fallbackCover}`}>
            {cover ? (
              <img src={libraryAssetUrl(cover.path)} alt={`${publication.title} cover`} />
            ) : (
              <>
                <span>{publication.subjects[0] ?? "Academic publication"}</span>
                <strong>{publication.title}</strong>
                <small>{publication.authors[0] ?? publication.publisher}</small>
              </>
            )}
          </div>
          <p className={styles.coverCaption}>{cover ? "Publisher or source cover" : "Cover image not available"}</p>
        </div>

        <div className={styles.body}>
          <p className={styles.eyebrow}>{publication.publicationType ?? "Academic publication"}</p>
          <h1>{publication.title}</h1>
          {publication.subtitle && <p className={styles.subtitle}>{publication.subtitle}</p>}
          <p className={styles.authors}>{publication.authors.join(", ") || "Author information unavailable"}</p>
          <div className={styles.subjects}>
            {publication.subjects.map(subject => <span key={subject}>{subject}</span>)}
          </div>

          <div className={styles.actions}>
            {edition && documentSource?.kind !== "federated" && (
              <button className={styles.primaryAction} type="button" onClick={() => onRead(publication, edition, outline[0])}>
                <BookOpen size={16} /> {hasReadingProgress ? "Continue reading" : "Read book"}
              </button>
            )}
            {documentSource?.kind === "federated" && (
              <a className={styles.primaryAction} href={documentSource.url} target="_blank" rel="noreferrer">
                <ExternalLink size={16} /> Read at source
              </a>
            )}
            <button className={styles.secondaryAction} type="button" aria-pressed={isFavorite} onClick={() => onToggleFavorite(publication.id)}>
              <Heart size={16} fill={isFavorite ? "currentColor" : "none"} />
              {isFavorite ? "Saved in My Library" : "Save to My Library"}
            </button>
            <button
              className={styles.iconAction}
              type="button"
              aria-label={linkCopied ? "Publication link copied" : "Copy publication link"}
              onClick={() => {
                void navigator.clipboard.writeText(window.location.href).then(() => setLinkCopied(true)).catch(() => setLinkCopied(false));
              }}
            >
              {linkCopied ? <Check size={16} /> : <Share2 size={16} />}
            </button>
          </div>

          {publication.description && <section className={styles.overview}><h2>Overview</h2><p>{publication.description}</p></section>}

          {edition && editions.length > 1 && (
            <label className={styles.editionPicker}>
              <span>Edition</span>
              <select value={edition.id} onChange={event => setSelectedEditionId(event.target.value)}>
                {editions.map(item => <option key={item.id} value={item.id}>{item.version}{item.publishedAt ? ` (${item.publishedAt})` : ""}</option>)}
              </select>
            </label>
          )}

          <dl className={styles.metadata}>
            <div><dt>Publisher</dt><dd>{publication.publisher}</dd></div>
            {edition?.publishedAt && <div><dt>Edition year</dt><dd>{edition.publishedAt}</dd></div>}
            {typeof pageCount === "number" && pageCount > 0 && <div><dt>Pages</dt><dd>{pageCount.toLocaleString()}</dd></div>}
            {publication.isbn && <div><dt>ISBN</dt><dd>{publication.isbn}</dd></div>}
            <div><dt>Language</dt><dd>{publication.language}</dd></div>
            {publication.academicLevel && <div><dt>Academic level</dt><dd>{publication.academicLevel}</dd></div>}
            <div><dt>Available formats</dt><dd>{formatLabels.join(", ") || "External source"}</dd></div>
            <div><dt>Access</dt><dd>{documentSource?.kind === "federated" ? "Read at external source" : documentSource ? "Readable in Lycium" : "Digital text"}</dd></div>
            {publication.externalIdentifiers?.map(identifier => <div key={`${identifier.scheme}:${identifier.value}`}><dt>{identifier.scheme}</dt><dd>{identifier.value}</dd></div>)}
            <div><dt>License</dt><dd><a href={publication.license.url} target="_blank" rel="noreferrer">{publication.license.name} <ExternalLink size={13} /></a></dd></div>
          </dl>

          <section className={styles.provenance}>
            <h2>Source and attribution</h2>
            <p>{publication.license.attribution}</p>
            <a href={publication.sourceUrl} target="_blank" rel="noreferrer">Open original publication record <ExternalLink size={13} /></a>
          </section>

          {outline.length > 0 && (
            <section className={styles.contents}>
              <h2>Contents</h2>
              <ol>
                {outline.slice(0, 16).map(node => (
                  <li key={node.id}>
                    <button type="button" onClick={() => edition && onRead(publication, edition, node)}>{node.title}</button>
                    {node.sourcePage ? <span>p. {node.sourcePage}</span> : null}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </article>
    </main>
  );
}
