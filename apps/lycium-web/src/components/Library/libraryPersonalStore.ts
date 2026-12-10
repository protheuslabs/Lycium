const FAVORITES_KEY = "lycium-library-favorites:v1";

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
