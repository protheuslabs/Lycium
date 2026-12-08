export type SavedLibraryPosition = {
  sectionId: string;
  pageNumber?: number;
  readingMode?: "normalized" | "original";
  updatedAt?: string;
};

/** Estimates reading progress from the last saved section or original PDF page. */
export function readingProgressPercent(
  position: SavedLibraryPosition,
  sectionIds: readonly string[],
  totalPages?: number,
): number {
  if (position.readingMode === "original" && Number.isFinite(position.pageNumber) && Number.isFinite(totalPages) && totalPages! > 0) {
    return Math.round(Math.max(0, Math.min(1, position.pageNumber! / totalPages!)) * 100);
  }
  const sectionIndex = sectionIds.indexOf(position.sectionId);
  if (sectionIndex < 0 || sectionIds.length === 0) return 0;
  return Math.round(((sectionIndex + 1) / sectionIds.length) * 100);
}

export function readSavedLibraryPosition(raw: string | null): SavedLibraryPosition | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const candidate = value as Record<string, unknown>;
    if (typeof candidate.sectionId !== "string" || !candidate.sectionId) return null;
    return {
      sectionId: candidate.sectionId,
      ...(typeof candidate.pageNumber === "number" && Number.isFinite(candidate.pageNumber) ? { pageNumber: candidate.pageNumber } : {}),
      ...(candidate.readingMode === "normalized" || candidate.readingMode === "original" ? { readingMode: candidate.readingMode } : {}),
      ...(typeof candidate.updatedAt === "string" && Number.isFinite(Date.parse(candidate.updatedAt)) ? { updatedAt: candidate.updatedAt } : {}),
    };
  } catch { return null; }
}
