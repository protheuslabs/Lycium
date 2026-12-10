import type { LibraryContentNode } from "@lycium/contracts";

export type NormalizedReadingPreferences = {
  fontScale: number;
  lineHeight: number;
  columnWidth: "narrow" | "medium" | "wide";
};

export const DEFAULT_READING_PREFERENCES: NormalizedReadingPreferences = {
  fontScale: 1,
  lineHeight: 1.65,
  columnWidth: "medium",
};

const PREFS_KEY = "lycium-library-preferences:v1";

export function loadReadingPreferences(): NormalizedReadingPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_READING_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<NormalizedReadingPreferences>;
    return {
      fontScale:
        typeof parsed.fontScale === "number" && Number.isFinite(parsed.fontScale)
          ? Math.max(0.85, Math.min(1.5, parsed.fontScale))
          : DEFAULT_READING_PREFERENCES.fontScale,
      lineHeight:
        typeof parsed.lineHeight === "number" && Number.isFinite(parsed.lineHeight)
          ? Math.max(1.35, Math.min(2.1, parsed.lineHeight))
          : DEFAULT_READING_PREFERENCES.lineHeight,
      columnWidth:
        parsed.columnWidth === "narrow" || parsed.columnWidth === "medium" || parsed.columnWidth === "wide"
          ? parsed.columnWidth
          : DEFAULT_READING_PREFERENCES.columnWidth,
    };
  } catch {
    return DEFAULT_READING_PREFERENCES;
  }
}

export function saveReadingPreferences(prefs: NormalizedReadingPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* Preferences are optional. */
  }
}

export function columnWidthMaxCh(width: NormalizedReadingPreferences["columnWidth"]): string {
  switch (width) {
    case "narrow":
      return "56ch";
    case "wide":
      return "84ch";
    case "medium":
    default:
      return "68ch";
  }
}

/**
 * Finds the deepest TOC node whose `sourcePage` is <= the visible PDF page.
 */
export function findTocNodeForPdfPage(
  nodes: readonly LibraryContentNode[],
  pageNumber: number,
): LibraryContentNode | null {
  let best: LibraryContentNode | null = null;
  for (const node of nodes) {
    if (typeof node.sourcePage === "number" && node.sourcePage <= pageNumber) {
      if (!best || (best.sourcePage ?? 0) <= node.sourcePage) {
        best = node;
      }
    }
  }
  return best;
}
