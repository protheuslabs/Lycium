"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, BookOpen, Check, FolderPlus, Trash2 } from "lucide-react";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import TopBar from "../TopBar/TopBar";
import LibrarySectionNavigation from "./LibrarySectionNavigation";
import { loadLibraryCatalogManifest } from "./libraryCatalogManifest";
import { libraryAssetUrl, libraryRepository } from "./libraryRepository";
import {
  createLibraryCollection,
  deleteLibraryCollection,
  loadLibraryCollections,
  renameLibraryCollection,
  setLibraryCollectionMembership,
  type LibraryCollection,
} from "./libraryPersonalStore";
import "./libraryCollections.css";

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const PICKER_PAGE_SIZE = 48;

function coverUrl(publication: LibraryPublication, editions: LibraryEdition[] = []) {
  const cover = publication.coverAssetId
    ? editions.flatMap((edition) => edition.assets).find((asset) => asset.id === publication.coverAssetId)
    : undefined;
  return cover ? libraryAssetUrl(cover.path) : "";
}

export default function LibraryCollectionsPage() {
  const [publications, setPublications] = useState<LibraryPublication[]>([]);
  const [editionsByPublication, setEditionsByPublication] = useState<Record<string, LibraryEdition[]>>({});
  const [collections, setCollections] = useState<LibraryCollection[]>([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [selectedCollectionId, setSelectedCollectionId] = useState("");
  const [pendingPublicationId, setPendingPublicationId] = useState("");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(PICKER_PAGE_SIZE);
  const [newName, setNewName] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let hasCatalog = false;
    setCollections(loadLibraryCollections());
    setPendingPublicationId(new URLSearchParams(window.location.search).get("publication") ?? "");

    const applyCatalog = (records: LibraryPublication[], editions: Record<string, LibraryEdition[]>) => {
      if (!active) return;
      hasCatalog = true;
      setPublications(records);
      setEditionsByPublication(editions);
      setError("");
      setIsCatalogLoading(false);
    };

    void loadLibraryCatalogManifest()
      .then((manifest) => applyCatalog(manifest.publications, manifest.editionsByPublication))
      .catch(() => { /* The repository remains an independent catalog source. */ });

    libraryRepository.listPublications()
      .then(async (records) => {
        const editions = await libraryRepository.listEditionsForPublications(records.map((publication) => publication.id));
        applyCatalog(records, editions);
      })
      .catch((cause: unknown) => {
        if (!active || hasCatalog) return;
        setError(cause instanceof Error ? cause.message : "The Library catalog could not be loaded.");
        setIsCatalogLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const selected = collections.find((collection) => collection.id === selectedCollectionId) ?? collections[0];
    if (selected) {
      if (selected.id !== selectedCollectionId) setSelectedCollectionId(selected.id);
      setRenameValue(selected.name);
    } else {
      setSelectedCollectionId("");
      setRenameValue("");
    }
  }, [collections, selectedCollectionId]);

  const publicationById = useMemo(() => new Map(publications.map((publication) => [publication.id, publication])), [publications]);
  const selectedCollection = collections.find((collection) => collection.id === selectedCollectionId) ?? collections[0];
  const pendingPublication = publicationById.get(pendingPublicationId);
  const filteredPublications = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return publications.filter((publication) => !query || [
      publication.title, publication.subtitle, publication.description, publication.publisher, publication.isbn,
      ...(publication.externalIdentifiers ?? []).map((identifier) => identifier.value),
      ...(publication.authors ?? []), ...(publication.subjects ?? []), ...(publication.tags ?? []),
    ].filter(Boolean).join(" ").toLocaleLowerCase().includes(query));
  }, [publications, search]);

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newName.trim()) return;
    const next = createLibraryCollection(newName);
    setCollections(next);
    setSelectedCollectionId(next[0]?.id ?? "");
    setNewName("");
    setMessage("Collection created on this device.");
  };

  const handleMembership = (publicationId: string, included: boolean) => {
    if (!selectedCollection) return;
    setCollections(setLibraryCollectionMembership(selectedCollection.id, publicationId, included));
    setMessage(included ? "Publication added to collection." : "Publication removed from collection.");
  };

  const handleRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCollection || !renameValue.trim()) return;
    setCollections(renameLibraryCollection(selectedCollection.id, renameValue));
    setMessage("Collection renamed.");
  };

  const handleDelete = () => {
    if (!selectedCollection) return;
    const next = deleteLibraryCollection(selectedCollection.id);
    setCollections(next);
    setSelectedCollectionId(next[0]?.id ?? "");
    setConfirmDelete(false);
    setMessage("Collection deleted. Publications remain in the Library.");
  };

  return (
    <div className="library-navigation-shell">
      <LibrarySectionNavigation />
      <div className="library-navigation-app">
      <div className="library-collections-page">
      <TopBar currentPage="library" />
      <main className="library-collections-main" id="main-content">
        <a className="library-collections-back" href={`${basePath}/library`}><ArrowLeft size={16} /> Back to Library</a>
        <header className="library-collections-header">
          <div><p className="library-collections-eyebrow">YOUR LIBRARY</p><h1>Collections</h1><p>Group books for a course, project, or reading list. Collections are stored on this browser.</p></div>
          <form onSubmit={handleCreate} className="library-collection-create">
            <label htmlFor="new-library-collection">New collection</label>
            <div><input id="new-library-collection" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. Organic chemistry" maxLength={80} /><button type="submit" disabled={!newName.trim()}><FolderPlus size={16} /> Create</button></div>
          </form>
        </header>

        {pendingPublication && <section className="library-collection-pending" aria-label="Add a publication">
          <div><span>Add publication</span><strong>{pendingPublication.title}</strong><small>{pendingPublication.authors.join(", ")}</small></div>
          <label>Destination
            <select value={selectedCollection?.id ?? ""} onChange={(event) => setSelectedCollectionId(event.target.value)} disabled={!collections.length}>
              {!collections.length && <option value="">Create a collection first</option>}
              {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => handleMembership(pendingPublication.id, true)} disabled={!selectedCollection || selectedCollection.publicationIds.includes(pendingPublication.id)}>
            <Check size={16} /> {selectedCollection?.publicationIds.includes(pendingPublication.id) ? "Already added" : "Add to collection"}
          </button>
        </section>}

        {message && <p className="library-collections-message" role="status">{message}</p>}
        {error && <p className="library-collections-error" role="alert">{error}</p>}

        <div className={`library-collections-layout${collections.length ? "" : " is-empty"}`}>
          <aside className="library-collections-sidebar" aria-label="Your collections">
            <div className="library-collections-sidebar-title"><h2>Your collections</h2><span>{collections.length}</span></div>
            {collections.length ? collections.map((collection) => (
              <button key={collection.id} type="button" className={collection.id === selectedCollection?.id ? "is-selected" : ""} aria-current={collection.id === selectedCollection?.id ? "page" : undefined} onClick={() => { setSelectedCollectionId(collection.id); setConfirmDelete(false); }}>
                <span>{collection.name}</span><small>{collection.publicationIds.length}</small>
              </button>
            )) : <p className="library-collections-empty-note">Create a collection to start organizing your saved books.</p>}
          </aside>

          <section className="library-collection-content" aria-live="polite">
            {selectedCollection ? <>
              <header className="library-collection-content-header">
                <div><p className="library-collections-eyebrow">COLLECTION</p><h2>{selectedCollection.name}</h2><span>{selectedCollection.publicationIds.length} {selectedCollection.publicationIds.length === 1 ? "publication" : "publications"}</span></div>
                <div className="library-collection-manage">
                  <form onSubmit={handleRename}><label className="visually-hidden" htmlFor="rename-library-collection">Rename collection</label><input id="rename-library-collection" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} maxLength={80} /><button type="submit" disabled={!renameValue.trim() || renameValue.trim() === selectedCollection.name}>Rename</button></form>
                  {confirmDelete ? <div className="library-collection-delete-confirm"><span>Delete this collection?</span><button type="button" onClick={handleDelete}>Delete</button><button type="button" onClick={() => setConfirmDelete(false)}>Cancel</button></div> : <button className="library-collection-delete-trigger" type="button" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /> Delete</button>}
                </div>
              </header>
              {selectedCollection.publicationIds.length ? <ul className="library-collection-books">{selectedCollection.publicationIds.map((id) => {
                const publication = publicationById.get(id);
                if (!publication) return null;
                const cover = coverUrl(publication, editionsByPublication[id]);
                return <li key={id}><a href={`${basePath}/library/publication?publication=${encodeURIComponent(id)}`}>{cover ? <img src={cover} alt="" loading="lazy" /> : <BookOpen size={17} />}<span><strong>{publication.title}</strong><small>{publication.authors.join(", ")}</small></span></a><button type="button" onClick={() => handleMembership(id, false)} aria-label={`Remove ${publication.title} from ${selectedCollection.name}`}><Trash2 size={15} /></button></li>;
              })}</ul> : <div className="library-collection-empty"><BookOpen size={24} /><p>This collection is empty.</p><span>Choose a publication below to add it.</span></div>}
            </> : <div className="library-collection-empty"><FolderPlus size={25} /><p>Your reading lists start here.</p><span>Create a collection above, then add publications to it.</span></div>}
          </section>
        </div>

        <section className="library-collection-picker">
          <div className="library-collection-picker-heading"><div><h2>Add publications</h2><p>Search the available Library catalog.</p></div><label><span className="visually-hidden">Search publications to add</span><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setVisibleCount(PICKER_PAGE_SIZE); }} placeholder="Search title, author, or subject" /></label></div>
          <ul>{filteredPublications.slice(0, visibleCount).map((publication) => {
            const included = selectedCollection?.publicationIds.includes(publication.id) ?? false;
            return <li key={publication.id}><a href={`${basePath}/library/publication?publication=${encodeURIComponent(publication.id)}`}><strong>{publication.title}</strong><span>{publication.authors.join(", ")} · {publication.publisher}</span></a><button type="button" onClick={() => handleMembership(publication.id, !included)} disabled={!selectedCollection || included}>{included ? <><Check size={15} /> Added</> : "Add"}</button></li>;
          })}</ul>
          {visibleCount < filteredPublications.length && <div className="library-catalog-pagination"><span>Showing {visibleCount} of {filteredPublications.length} publications</span><button type="button" onClick={() => setVisibleCount(count => count + PICKER_PAGE_SIZE)}>Show more publications</button></div>}
          {isCatalogLoading ? <p className="library-collection-empty-note">Loading publications…</p> : !filteredPublications.length && <p className="library-collection-empty-note">No publications match this search.</p>}
        </section>
      </main>
      </div>
    </div>
    </div>
  );
}
