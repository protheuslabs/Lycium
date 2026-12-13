const FAVORITES_KEY = "lycium-library-favorites:v1";
const COLLECTIONS_KEY = "lycium-library-collections:v1";

export type LibraryCollection = {
  id: string;
  name: string;
  publicationIds: string[];
  createdAt: string;
  updatedAt: string;
};

export function loadLibraryCollections(): LibraryCollection[] {
  try {
    const raw = localStorage.getItem(COLLECTIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LibraryCollection => {
      if (!item || typeof item !== "object") return false;
      const record = item as Record<string, unknown>;
      return typeof record.id === "string" && typeof record.name === "string" && Array.isArray(record.publicationIds)
        && typeof record.createdAt === "string" && typeof record.updatedAt === "string";
    })
      .map(item => ({ ...item, publicationIds: item.publicationIds.filter((id): id is string => typeof id === "string") }));
  } catch {
    return [];
  }
}

function saveLibraryCollections(collections: LibraryCollection[]): LibraryCollection[] {
  try { localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(collections)); } catch { /* Personal collections are optional. */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("lycium-library-collections-changed"));
  return collections;
}

export function createLibraryCollection(name: string): LibraryCollection | null {
  const normalized = name.trim();
  if (!normalized) return null;
  const existing = loadLibraryCollections();
  if (existing.some(collection => collection.name.toLocaleLowerCase() === normalized.toLocaleLowerCase())) return null;
  const timestamp = new Date().toISOString();
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `library-collection-${crypto.randomUUID()}`
    : `library-collection-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const collection = { id, name: normalized, publicationIds: [], createdAt: timestamp, updatedAt: timestamp };
  saveLibraryCollections([collection, ...existing]);
  return collection;
}

export function renameLibraryCollection(collectionId: string, name: string): LibraryCollection[] {
  const normalized = name.trim();
  if (!normalized) return loadLibraryCollections();
  const collections = loadLibraryCollections();
  if (collections.some(collection => collection.id !== collectionId && collection.name.toLocaleLowerCase() === normalized.toLocaleLowerCase())) return collections;
  return saveLibraryCollections(collections.map(collection => collection.id === collectionId
    ? { ...collection, name: normalized, updatedAt: new Date().toISOString() }
    : collection));
}

export function deleteLibraryCollection(collectionId: string): LibraryCollection[] {
  return saveLibraryCollections(loadLibraryCollections().filter(collection => collection.id !== collectionId));
}

export function setLibraryCollectionMembership(collectionId: string, publicationId: string, included: boolean): LibraryCollection[] {
  return saveLibraryCollections(loadLibraryCollections().map(collection => {
    if (collection.id !== collectionId) return collection;
    const publicationIds = included
      ? [...new Set([publicationId, ...collection.publicationIds])]
      : collection.publicationIds.filter(id => id !== publicationId);
    return { ...collection, publicationIds, updatedAt: new Date().toISOString() };
  }));
}

export function loadFavoritePublicationIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function toggleFavoritePublication(publicationId: string): string[] {
  const current = loadFavoritePublicationIds();
  const next = current.includes(publicationId)
    ? current.filter((id) => id !== publicationId)
    : [publicationId, ...current];
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    /* Storage is optional. */
  }
  return next;
}

export function removeFromReadingHistory(publicationId: string, editionId: string): void {
  try {
    localStorage.removeItem(`lycium-library-position:v1:${publicationId}:${editionId}`);
    localStorage.removeItem(`lycium-library-position-${publicationId}`);
  } catch {
    /* Storage is optional. */
  }
}
