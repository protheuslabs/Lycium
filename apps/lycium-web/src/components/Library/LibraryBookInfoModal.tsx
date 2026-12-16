"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, ExternalLink, Heart, X } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { libraryAssetUrl } from "./libraryRepository";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { getLibraryEditionOptionLabel, uniqueLibraryEditionOptions, publicationCoverAsset } from "./libraryEditionOptions";
import { LibraryCoverImage } from "./LibraryCoverImage";

export function LibraryBookInfoModal({
  publication,
  editions,
  isFavorite,
  hasReadingProgress,
  onToggleFavorite,
  onRead,
  onClose,
}: {
  publication: LibraryPublication;
  editions: LibraryEdition[];
  isFavorite: boolean;
  hasReadingProgress: boolean;
  onToggleFavorite: (publicationId: string) => void;
  onRead: (publication: LibraryPublication, edition: LibraryEdition) => void;
  onClose: () => void;
}) {
  const [selectedEditionId, setSelectedEditionId] = useState(editions[0]?.id ?? "");
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  const activeEdition = editions.find((ed) => ed.id === selectedEditionId) ?? editions[0];
  const editionOptions = uniqueLibraryEditionOptions(editions);
  const coverAsset = publicationCoverAsset(publication, editions);
  const coverUrl = coverAsset ? libraryAssetUrl(coverAsset.path) : "";
  const pageCount = activeEdition?.importReport.sourcePageCount;
  const resolvedDoc = activeEdition ? resolveEditionDocumentSource(activeEdition) : null;
  const canReadInLycium = activeEdition && (hasNormalizedContent(activeEdition) || Boolean(resolvedDoc && resolvedDoc.kind !== "federated"));
  const formats = [
    ...(activeEdition && hasNormalizedContent(activeEdition) ? ["Normalized Text"] : []),
    ...(resolvedDoc ? [resolvedDoc.kind === "federated" ? "Read at source" : resolvedDoc.kind === "external_http" ? "External PDF" : "Original PDF"] : []),
  ];

  return (
    <dialog
      ref={dialogRef}
      className="library-info-dialog"
      aria-label={`About ${publication.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="library-modal-card">
        <button type="button" className="library-modal-close" aria-label="Close book details" onClick={onClose}>
          <X size={18} />
        </button>

        <div className="library-modal-body">
          <div className="library-modal-cover">
            <LibraryCoverImage src={coverUrl} alt={`${publication.title} cover`} lazy={false} fallback={
              <div className="library-cover-fallback">
                <BookOpen size={28} />
                <span>{publication.title}</span>
              </div>
            } />
          </div>

          <div className="library-modal-details">
            <div className="library-modal-subjects">{publication.subjects.join(" · ")}</div>
            <h2>{publication.title}</h2>
            {publication.subtitle && <p className="library-modal-subtitle">{publication.subtitle}</p>}
            <p className="library-modal-authors">{publication.authors.join(", ")}</p>

            <dl className="library-modal-meta-grid">
              <div>
                <dt>Publisher</dt>
                <dd>{publication.publisher}</dd>
              </div>
              {activeEdition?.publishedAt && (
                <div>
                  <dt>Published</dt>
                  <dd>{activeEdition.publishedAt}</dd>
                </div>
              )}
              {typeof pageCount === "number" && pageCount > 0 && (
                <div>
                  <dt>Pages</dt>
                  <dd>{pageCount}</dd>
                </div>
              )}
              <div>
                <dt>Formats</dt>
                <dd>{formats.join(", ")}</dd>
              </div>
              <div>
                <dt>License</dt>
                <dd>
                  <a href={publication.license.url} target="_blank" rel="noreferrer">
                    {publication.license.name} <ExternalLink size={12} />
                  </a>
                </dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>
                  <a href={publication.sourceUrl} target="_blank" rel="noreferrer">
                    Original record <ExternalLink size={12} />
                  </a>
                </dd>
              </div>
            </dl>

            {editionOptions.length > 1 && (
              <label className="library-modal-edition-select">
                <span>Edition</span>
                <select value={activeEdition?.id ?? ""} onChange={(e) => setSelectedEditionId(e.target.value)}>
                  {editionOptions.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {getLibraryEditionOptionLabel(ed)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <p className="library-modal-attribution">{publication.license.attribution}</p>

            <div className="library-modal-actions">
              {activeEdition && (resolvedDoc || hasNormalizedContent(activeEdition)) && (
                <button
                  type="button"
                  className="library-primary-btn"
                  onClick={() => {
                    onRead(publication, activeEdition);
                    onClose();
                  }}
                >
                  {canReadInLycium ? <BookOpen size={15} /> : <ExternalLink size={15} />}
                  {canReadInLycium ? (hasReadingProgress ? "Continue Reading" : "Read in Lycium") : "Read at source"}
                </button>
              )}
              <button
                type="button"
                className="library-secondary-btn"
                aria-pressed={isFavorite}
                onClick={() => onToggleFavorite(publication.id)}
              >
                <Heart size={15} fill={isFavorite ? "currentColor" : "none"} />
                {isFavorite ? "Saved in My Library" : "Save to My Library"}
              </button>
              <a
                className="library-secondary-btn library-detail-page-link"
                href={`${(process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "")}/library/publication?publication=${encodeURIComponent(publication.id)}`}
              >
                Full publication details
              </a>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
