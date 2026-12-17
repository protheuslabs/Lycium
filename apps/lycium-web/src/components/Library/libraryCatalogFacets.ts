import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";

export type CatalogFacetKey = "publicationType" | "academicLevel" | "language" | "publisher" | "author" | "license" | "format" | "year" | "availability";
export type CatalogFacets = Record<CatalogFacetKey, string>;

export function matchesCatalogFacets(item: LibraryPublication, editions: LibraryEdition[], facets: CatalogFacets, subject: string): boolean {
  if (subject !== "All subjects" && !item.subjects.includes(subject)) return false;
  if (facets.publicationType && item.publicationType !== facets.publicationType) return false;
  if (facets.academicLevel && item.academicLevel !== facets.academicLevel) return false;
  if (facets.language && item.language !== facets.language) return false;
  if (facets.publisher && item.publisher !== facets.publisher) return false;
  if (facets.author && !item.authors.includes(facets.author) && !item.editors?.includes(facets.author)) return false;
  if (facets.license && item.license.name !== facets.license) return false;
  if (facets.year && !editions.some(edition => edition.publishedAt?.slice(0, 4) === facets.year)) return false;
  if (facets.format && !editions.some(edition =>
    edition.externalSource?.format?.toUpperCase() === facets.format ||
    (facets.format === "PDF" && Boolean(edition.originalDocumentPath)) ||
    edition.assets.some(asset => (asset.mediaType === "application/pdf" && facets.format === "PDF") ||
      (asset.mediaType === "application/epub+zip" && facets.format === "EPUB")))) return false;
  if (facets.availability) {
    const internal = editions.some(edition => {
      const source = resolveEditionDocumentSource(edition);
      return hasNormalizedContent(edition) || Boolean(source && source.kind !== "federated");
    });
    const external = editions.some(edition => resolveEditionDocumentSource(edition)?.kind === "federated");
    if ((internal ? "Read in Lycium" : external ? "Read at source" : "Details only") !== facets.availability) return false;
  }
  return true;
}
