export type AnnotationColor = "yellow" | "green" | "blue" | "pink";

export type LibraryAnnotation = {
  id: string;
  publicationId: string;
  editionId: string;
  sectionId: string;
  pageNumber?: number;
  pageTextOffset?: number;
  epubCfi?: string;
  quote: string;
  note: string;
  color: AnnotationColor;
  createdAt: string;
};

const KEY_PREFIX = "lycium-library-annotations:v1";

export function listLibraryAnnotations(): LibraryAnnotation[] {
  const items: LibraryAnnotation[] = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(`${KEY_PREFIX}:`)) continue;
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(parsed)) items.push(...parsed.filter((item): item is LibraryAnnotation =>
        Boolean(item && typeof item.id === "string" && typeof item.publicationId === "string" &&
          typeof item.editionId === "string" && typeof item.sectionId === "string" &&
          typeof item.quote === "string" && typeof item.note === "string" && typeof item.createdAt === "string")));
    }
  } catch { /* Local storage may be unavailable. */ }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function annotationsKey(publicationId: string, editionId: string): string {
  return `${KEY_PREFIX}:${publicationId}:${editionId}`;
}

export function listEditionAnnotations(publicationId: string, editionId: string): LibraryAnnotation[] {
  if (!publicationId || !editionId) return [];
  try {
    const raw = localStorage.getItem(annotationsKey(publicationId, editionId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LibraryAnnotation[]) : [];
  } catch {
    return [];
  }
}

function saveAnnotations(publicationId: string, editionId: string, items: LibraryAnnotation[]): void {
  try {
    localStorage.setItem(annotationsKey(publicationId, editionId), JSON.stringify(items));
  } catch {
    /* Storage is optional. */
  }
}

export function addEditionAnnotation(
  publicationId: string,
  editionId: string,
  input: Omit<LibraryAnnotation, "id" | "publicationId" | "editionId" | "createdAt">,
): LibraryAnnotation[] {
  const current = listEditionAnnotations(publicationId, editionId);
  const created: LibraryAnnotation = {
    id: `ann-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    publicationId,
    editionId,
    ...input,
    createdAt: new Date().toISOString(),
  };
  const next = [created, ...current];
  saveAnnotations(publicationId, editionId, next);
  return next;
}

export function updateEditionAnnotationNote(
  publicationId: string,
  editionId: string,
  annotationId: string,
  note: string,
): LibraryAnnotation[] {
  const next = listEditionAnnotations(publicationId, editionId).map((item) =>
    item.id === annotationId ? { ...item, note } : item,
  );
  saveAnnotations(publicationId, editionId, next);
  return next;
}

export function removeEditionAnnotation(
  publicationId: string,
  editionId: string,
  annotationId: string,
): LibraryAnnotation[] {
  const next = listEditionAnnotations(publicationId, editionId).filter((item) => item.id !== annotationId);
  saveAnnotations(publicationId, editionId, next);
  return next;
}

export function updateEditionAnnotationColor(
  publicationId: string,
  editionId: string,
  annotationId: string,
  color: AnnotationColor,
): LibraryAnnotation[] {
  const next = listEditionAnnotations(publicationId, editionId).map((item) =>
    item.id === annotationId ? { ...item, color } : item,
  );
  saveAnnotations(publicationId, editionId, next);
  return next;
}
