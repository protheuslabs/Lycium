export type AnnotationColor = "yellow" | "green" | "blue" | "pink";

export type LibraryAnnotation = {
  id: string;
  publicationId: string;
  editionId: string;
  sectionId: string;
  pageNumber?: number;
  quote: string;
  note: string;
  color: AnnotationColor;
  createdAt: string;
};

const KEY_PREFIX = "lycium-library-annotations:v1";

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
