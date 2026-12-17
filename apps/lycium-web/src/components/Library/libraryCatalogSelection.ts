import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { matchesCatalogFacets, type CatalogFacets } from "./libraryCatalogFacets";
import { matchesLibraryPublication } from "./libraryPublicationSearch";

export function selectCatalogPublications(
  publications: LibraryPublication[], editions: Record<string, LibraryEdition[]>,
  facets: CatalogFacets, subject: string, query: string, passageIds: Set<string>,
) {
  return publications.filter(book =>
    matchesCatalogFacets(book, editions[book.id] ?? [], facets, subject) &&
    (!query || matchesLibraryPublication(book, query) || passageIds.has(book.id)));
}
