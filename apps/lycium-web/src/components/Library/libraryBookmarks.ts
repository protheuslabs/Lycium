export type LibraryBookmark = {
  id: string;
  publicationId: string;
  editionId: string;
  mode: "normalized" | "original";
  sectionId: string;
  pageNumber?: number;
  epubCfi?: string;
  title: string;
  sectionTitle?: string;
  createdAt: string;
};

const STORAGE_PREFIX = "lycium-library-bookmarks:v2";
const LEGACY_V1_PREFIX = "lycium-library-bookmark:v1";
const LEGACY_BASE_PREFIX = "lycium-library-bookmark-";

function bookmarksKey(publicationId: string, editionId: string): string {
  return `${STORAGE_PREFIX}:${publicationId}:${editionId}`;
}

function readRawBookmarks(raw: string | null): LibraryBookmark[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LibraryBookmark => {
      if (!item || typeof item !== "object") return false;
      const candidate = item as Record<string, unknown>;
      return (
        typeof candidate.id === "string" &&
        typeof candidate.publicationId === "string" &&
        typeof candidate.editionId === "string" &&
        (candidate.mode === "normalized" || candidate.mode === "original") &&
        typeof candidate.sectionId === "string" &&
        typeof candidate.title === "string" &&
        typeof candidate.createdAt === "string"
      );
    });
  } catch {
    return [];
  }
}

function saveEditionBookmarks(publicationId: string, editionId: string, bookmarks: LibraryBookmark[]): void {
  try {
    localStorage.setItem(bookmarksKey(publicationId, editionId), JSON.stringify(bookmarks));
  } catch {
    /* Storage is optional. */
  }
}

/**
 * Loads all bookmarks for a publication edition, migrating any legacy v1/unversioned
 * single-section bookmark on first read without losing user state.
 */
export function listEditionBookmarks(
  publicationId: string,
  editionId: string,
  resolveSectionTitle?: (sectionId: string) => string | undefined,
): LibraryBookmark[] {
  if (!publicationId || !editionId) return [];
  try {
    const key = bookmarksKey(publicationId, editionId);
    const existingRaw = localStorage.getItem(key);
    if (existingRaw !== null) {
      return readRawBookmarks(existingRaw);
    }

    const legacySectionId =
      localStorage.getItem(`${LEGACY_V1_PREFIX}:${publicationId}:${editionId}`) ??
      localStorage.getItem(`${LEGACY_BASE_PREFIX}${publicationId}`);

    if (legacySectionId) {
      const sectionTitle = resolveSectionTitle?.(legacySectionId);
      const migrated: LibraryBookmark[] = [
        {
          id: `bm-migrated-${legacySectionId}`,
          publicationId,
          editionId,
          mode: "normalized",
          sectionId: legacySectionId,
          title: sectionTitle || legacySectionId,
          sectionTitle,
          createdAt: new Date().toISOString(),
        },
      ];
      saveEditionBookmarks(publicationId, editionId, migrated);
      return migrated;
    }
    return [];
  } catch {
    return [];
  }
}

export function isLocationBookmarked(
  bookmarks: readonly LibraryBookmark[],
  mode: "normalized" | "original",
  sectionId: string,
  pageNumber?: number,
  epubCfi?: string,
): LibraryBookmark | undefined {
  if (mode === "original" && epubCfi) return bookmarks.find(bm => bm.mode === "original" && bm.epubCfi === epubCfi);
  if (mode === "original" && typeof pageNumber === "number" && Number.isFinite(pageNumber)) {
    return bookmarks.find((bm) => bm.mode === "original" && bm.pageNumber === pageNumber);
  }
  return bookmarks.find((bm) => bm.mode === "normalized" && bm.sectionId === sectionId);
}

export function toggleLocationBookmark(
  publicationId: string,
  editionId: string,
  input: {
    mode: "normalized" | "original";
    sectionId: string;
    pageNumber?: number;
    epubCfi?: string;
    sectionTitle?: string;
  },
): { bookmarks: LibraryBookmark[]; added: boolean } {
  const current = listEditionBookmarks(publicationId, editionId);
  const existing = isLocationBookmarked(current, input.mode, input.sectionId, input.pageNumber, input.epubCfi);
  if (existing) {
    const next = current.filter((bm) => bm.id !== existing.id);
    saveEditionBookmarks(publicationId, editionId, next);
    return { bookmarks: next, added: false };
  }

  const defaultTitle =
    input.epubCfi ? input.sectionTitle || "EPUB location" : input.mode === "original" && typeof input.pageNumber === "number"
      ? `Page ${input.pageNumber}${input.sectionTitle ? ` — ${input.sectionTitle}` : ""}`
      : input.sectionTitle || input.sectionId;

  const created: LibraryBookmark = {
    id: `bm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    publicationId,
    editionId,
    mode: input.mode,
    sectionId: input.sectionId,
    ...(input.mode === "original" && typeof input.pageNumber === "number" ? { pageNumber: input.pageNumber } : {}),
    ...(input.epubCfi ? { epubCfi: input.epubCfi } : {}),
    title: defaultTitle,
    ...(input.sectionTitle ? { sectionTitle: input.sectionTitle } : {}),
    createdAt: new Date().toISOString(),
  };
  const next = [created, ...current];
  saveEditionBookmarks(publicationId, editionId, next);
  return { bookmarks: next, added: true };
}

export function renameEditionBookmark(
  publicationId: string,
  editionId: string,
  bookmarkId: string,
  newTitle: string,
): LibraryBookmark[] {
  const trimmed = newTitle.trim();
  const current = listEditionBookmarks(publicationId, editionId);
  if (!trimmed) return current;
  const next = current.map((bm) => (bm.id === bookmarkId ? { ...bm, title: trimmed } : bm));
  saveEditionBookmarks(publicationId, editionId, next);
  return next;
}

export function removeEditionBookmark(
  publicationId: string,
  editionId: string,
  bookmarkId: string,
): LibraryBookmark[] {
  const current = listEditionBookmarks(publicationId, editionId);
  const next = current.filter((bm) => bm.id !== bookmarkId);
  saveEditionBookmarks(publicationId, editionId, next);
  return next;
}
