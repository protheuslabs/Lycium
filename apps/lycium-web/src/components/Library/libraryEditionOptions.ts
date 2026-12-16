import type { LibraryEdition } from "@lycium/contracts";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";

export function getLibraryEditionOptionLabel(edition: LibraryEdition) {
  const document = resolveEditionDocumentSource(edition);
  const formats = [
    hasNormalizedContent(edition) ? "Digital text" : "",
    document ? document.kind === "federated" ? "External source" : "PDF" : "",
  ].filter(Boolean);
  const pageCount = edition.importReport.sourcePageCount;
  return [
    edition.version,
    edition.publishedAt,
    formats.length ? formats.join(" + ") : "Metadata only",
    typeof pageCount === "number" && pageCount > 0 ? `${pageCount} pages` : "",
  ].filter(Boolean).join(" · ");
}

export function uniqueLibraryEditionOptions(editions: LibraryEdition[]) {
  const seen = new Set<string>();
  return editions.filter((edition) => {
    const key = [getLibraryEditionOptionLabel(edition), edition.sourceUrl, edition.language].join("|").toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
