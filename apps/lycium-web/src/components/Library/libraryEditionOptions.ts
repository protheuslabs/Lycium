import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";

export function preferredLibraryEdition(publication: LibraryPublication, editions: LibraryEdition[]): LibraryEdition | undefined {
  const published = editions.filter(edition => edition.status === undefined || edition.status === "published");
  for (const id of publication.editionIds) {
    const match = published.find(edition => edition.id === id);
    if (match) return match;
  }
  return published[0];
}

// A publication's explicitly registered cover may live on a different
// revision than the edition selected for reading.
export function publicationCoverAsset(publication: LibraryPublication, editions: LibraryEdition[]) {
  if (!publication.coverAssetId) return undefined;
  for (const edition of editions) {
    if (edition.publicationId !== publication.id || (edition.status && edition.status !== "published")) continue;
    const asset = edition.assets.find(item => item.id === publication.coverAssetId);
    if (asset) return asset;
  }
  return undefined;
}

export function getLibraryEditionOptionLabel(edition: LibraryEdition) {
  const document = resolveEditionDocumentSource(edition);
  const formats = [
    hasNormalizedContent(edition) ? "Digital text" : "",
    document ? document.kind === "federated" ? "External source" : document.format.toUpperCase() : "",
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
