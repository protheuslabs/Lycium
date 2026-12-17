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
    const parsed: unknown = JSON.parse(localStorage.getItem(COLLECTIONS_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LibraryCollection => Boolean(
      item && typeof item === "object" &&
      typeof item.id === "string" && typeof item.name === "string" &&
      Array.isArray(item.publicationIds) &&
      item.publicationIds.every((id: unknown) => typeof id === "string") &&
      typeof item.createdAt === "string" && typeof item.updatedAt === "string",
    ));
  } catch {
    return [];
  }
}

function saveLibraryCollections(collections: LibraryCollection[]): LibraryCollection[] {
  try { localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(collections)); } catch { /* Browser storage is optional. */ }
  return collections;
}

export function createLibraryCollection(name: string): LibraryCollection[] {
  const normalizedName = name.trim();
  if (!normalizedName) return loadLibraryCollections();
  const now = new Date().toISOString();
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `collection-${Date.now().toString(36)}`;
  return saveLibraryCollections([{ id, name: normalizedName, publicationIds: [], createdAt: now, updatedAt: now }, ...loadLibraryCollections()]);
}

export function renameLibraryCollection(collectionId: string, name: string): LibraryCollection[] {
  const normalizedName = name.trim();
  if (!normalizedName) return loadLibraryCollections();
  return saveLibraryCollections(loadLibraryCollections().map((collection) => collection.id === collectionId
    ? { ...collection, name: normalizedName, updatedAt: new Date().toISOString() }
    : collection));
}

export function deleteLibraryCollection(collectionId: string): LibraryCollection[] {
  return saveLibraryCollections(loadLibraryCollections().filter((collection) => collection.id !== collectionId));
}

export function setLibraryCollectionMembership(collectionId: string, publicationId: string, included: boolean): LibraryCollection[] {
  return saveLibraryCollections(loadLibraryCollections().map((collection) => {
    if (collection.id !== collectionId) return collection;
    const publicationIds = included
      ? [...new Set([...collection.publicationIds, publicationId])]
      : collection.publicationIds.filter((id) => id !== publicationId);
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
