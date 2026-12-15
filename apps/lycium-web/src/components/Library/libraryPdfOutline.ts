import type { PDFDocumentProxy } from "pdfjs-dist";

export type LibraryPdfOutlineEntry = {
  title: string;
  page: number | null;
  children: LibraryPdfOutlineEntry[];
};

type RawOutlineEntry = {
  title?: string;
  dest?: string | unknown[] | null;
  items?: RawOutlineEntry[];
};

type OutlineDocument = Pick<PDFDocumentProxy, "getOutline" | "getDestination" | "getPageIndex">;

export async function resolveLibraryPdfOutline(
  document: OutlineDocument,
  pageCount: number,
): Promise<LibraryPdfOutlineEntry[]> {
  const raw = await document.getOutline() as RawOutlineEntry[] | null;
  if (!raw?.length) return [];

  const namedDestinations = new Map<string, Promise<unknown[] | null>>();
  const resolveDestination = (destination: string | unknown[] | null | undefined) => {
    if (typeof destination !== "string") return Promise.resolve(destination);
    let result = namedDestinations.get(destination);
    if (!result) {
      result = document.getDestination(destination) as Promise<unknown[] | null>;
      namedDestinations.set(destination, result);
    }
    return result;
  };

  const resolveEntries = async (entries: RawOutlineEntry[]): Promise<LibraryPdfOutlineEntry[]> => Promise.all(
    entries.map(async entry => {
      let page: number | null = null;
      try {
        const destination = await resolveDestination(entry.dest);
        const pageReference = destination?.[0];
        if (typeof pageReference === "number") page = pageReference + 1;
        else if (pageReference != null) page = await document.getPageIndex(pageReference as Parameters<PDFDocumentProxy["getPageIndex"]>[0]) + 1;
        if (page != null && (page < 1 || page > pageCount)) page = null;
      } catch {
        // Preserve an unresolved heading and its children; one bad link must not hide the outline.
      }
      return {
        title: entry.title?.trim() || "Untitled section",
        page,
        children: await resolveEntries(entry.items ?? []),
      };
    }),
  );

  return resolveEntries(raw);
}
