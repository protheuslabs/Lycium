"use client";

import { useEffect, useState } from "react";
import { BookOpen, ExternalLink, Heart, Pencil, Plus, Trash2, X } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { libraryAssetUrl } from "./libraryRepository";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";
import { browserPathForRoute } from "../../utils/courseRouting";
import { createLibraryCollection, deleteLibraryCollection, loadLibraryCollections, renameLibraryCollection, setLibraryCollectionMembership, type LibraryCollection } from "./libraryPersonalStore";
import collectionStyles from "./libraryCollections.module.css";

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
  const [collections, setCollections] = useState<LibraryCollection[]>([]);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [collectionError, setCollectionError] = useState("");
  const [editingCollectionId, setEditingCollectionId] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [deleteCollectionId, setDeleteCollectionId] = useState("");
  const activeEdition = editions.find((ed) => ed.id === selectedEditionId) ?? editions[0];
  const coverAsset = publication.coverAssetId
    ? activeEdition?.assets.find((asset) => asset.id === publication.coverAssetId)
    : undefined;
  const coverUrl = coverAsset ? libraryAssetUrl(coverAsset.path) : "";
  const pageCount = activeEdition?.importReport.sourcePageCount;
  const resolvedDoc = activeEdition ? resolveEditionDocumentSource(activeEdition) : null;
  const formats = [
    ...(activeEdition && hasNormalizedContent(activeEdition) ? ["Normalized Text"] : []),
    ...(resolvedDoc ? [resolvedDoc.kind === "federated" ? "Read at source" : resolvedDoc.kind === "external_http" ? "External PDF" : "Original PDF"] : []),
  ];

  useEffect(() => setCollections(loadLibraryCollections()), []);

  const addCollection = () => {
    const name = newCollectionName.trim();
    if (!name) { setCollectionError("Enter a collection name."); return; }
    if (collections.some(collection => collection.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setCollectionError("A collection with that name already exists.");
      return;
    }
    const created = createLibraryCollection(name);
    if (!created) { setCollectionError("The collection could not be saved in this browser."); return; }
    setCollections(loadLibraryCollections());
    setNewCollectionName("");
    setCollectionError("");
  };

  const saveCollectionName = (collection: LibraryCollection) => {
    const name = renameValue.trim();
    if (!name) { setCollectionError("Enter a collection name."); return; }
    if (collections.some(item => item.id !== collection.id && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setCollectionError("A collection with that name already exists.");
      return;
    }
    setCollections(renameLibraryCollection(collection.id, name));
    setEditingCollectionId("");
    setCollectionError("");
  };

  return (
    <div
      className="library-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`About ${publication.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="library-modal-card">
        <button type="button" className="library-modal-close" aria-label="Close book details" onClick={onClose}>
          <X size={18} />
        </button>

        <div className="library-modal-body">
          <div className="library-modal-cover">
            {coverUrl ? (
              <img src={coverUrl} alt={`${publication.title} cover`} />
            ) : (
              <div className="library-cover-fallback">
                <BookOpen size={28} />
                <span>{publication.title}</span>
              </div>
            )}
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

            {editions.length > 1 && (
              <label className="library-modal-edition-select">
                <span>Edition</span>
                <select value={activeEdition?.id ?? ""} onChange={(e) => setSelectedEditionId(e.target.value)}>
                  {editions.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.version} {ed.publishedAt ? `(${ed.publishedAt})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <p className="library-modal-attribution">{publication.license.attribution}</p>

            <section className={collectionStyles.panel} aria-label="Publication collections">
              <div className={collectionStyles.heading}><strong>Collections</strong><span>Organize this publication in your browser</span></div>
              <form className={collectionStyles.create} onSubmit={event => { event.preventDefault(); addCollection(); }}>
                <input aria-label="New collection name" value={newCollectionName} onChange={event => { setNewCollectionName(event.target.value); setCollectionError(""); }} placeholder="Create a collection" maxLength={80}/>
                <button type="submit" aria-label="Create collection"><Plus size={16}/><span>Create</span></button>
              </form>
              {collectionError && <p className={collectionStyles.error} role="status">{collectionError}</p>}
              {collections.length ? <ul className={collectionStyles.list}>
                {collections.map(collection => <li key={collection.id}>
                  {editingCollectionId === collection.id ? <form className={collectionStyles.rename} onSubmit={event => { event.preventDefault(); saveCollectionName(collection); }}>
                    <input aria-label={`Rename ${collection.name}`} autoFocus value={renameValue} maxLength={80} onChange={event => { setRenameValue(event.target.value); setCollectionError(""); }}/>
                    <button type="submit">Save</button><button type="button" onClick={() => setEditingCollectionId("")}>Cancel</button>
                  </form> : <>
                    <label className={collectionStyles.membership}>
                      <input type="checkbox" checked={collection.publicationIds.includes(publication.id)} onChange={event => setCollections(setLibraryCollectionMembership(collection.id, publication.id, event.target.checked))}/>
                      <span>{collection.name}</span><small>{collection.publicationIds.length}</small>
                    </label>
                    <div className={collectionStyles.actions}>
                      <button type="button" aria-label={`Rename ${collection.name}`} onClick={() => { setEditingCollectionId(collection.id); setRenameValue(collection.name); setCollectionError(""); }}><Pencil size={14}/></button>
                      {deleteCollectionId === collection.id ? <><button type="button" onClick={() => setDeleteCollectionId("")}>Keep</button><button type="button" className={collectionStyles.deleteConfirm} onClick={() => { setCollections(deleteLibraryCollection(collection.id)); setDeleteCollectionId(""); }}>Delete</button></> : <button type="button" aria-label={`Delete ${collection.name}`} onClick={() => setDeleteCollectionId(collection.id)}><Trash2 size={14}/></button>}
                    </div>
                  </>}
                </li>)}
              </ul> : <p className={collectionStyles.empty}>No collections yet. Create one to organize your reading.</p>}
            </section>

            <div className="library-modal-actions">
              {activeEdition && (
                <button
                  type="button"
                  className="library-primary-btn"
                  onClick={() => {
                    onRead(publication, activeEdition);
                    onClose();
                  }}
                >
                  <BookOpen size={15} /> {hasReadingProgress ? "Continue Reading" : "Read"}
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
              <a className="library-secondary-btn" href={`${browserPathForRoute("/library")}?publication=${encodeURIComponent(publication.id)}`}>
                Publication details <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
