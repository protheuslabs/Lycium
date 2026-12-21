import type { LibraryPublication } from "@lycium/contracts";

export function matchesLibraryPublication(publication: LibraryPublication, query: string): boolean {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return true;
  const metadata = [publication.title, publication.subtitle, publication.description, publication.publisher,
    ...publication.authors, ...(publication.editors ?? []), ...publication.subjects, ...(publication.tags ?? [])];
  if (metadata.some(value => value?.toLocaleLowerCase().includes(term))) return true;
  const identifiers = [publication.isbn, ...(publication.externalIdentifiers ?? []).map(item => item.value)];
  const compactTerm = term.replace(/[\s-]/g, "");
  return identifiers.some(value => value && (value.toLocaleLowerCase().includes(term) ||
    (compactTerm.length >= 3 && value.toLocaleLowerCase().replace(/[\s-]/g, "").includes(compactTerm))));
}
