import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";

export type LibraryCatalogBook = { publication: LibraryPublication; edition: LibraryEdition };
export type LibraryDiscoverShelf = { id: string; title: string; books: LibraryCatalogBook[]; subject?: string };

function importTimestamp(edition: LibraryEdition): number | null {
  const value = edition.importedAt ? Date.parse(edition.importedAt) : Number.NaN;
  return Number.isFinite(value) ? value : null;
}

export function buildLibraryDiscoverShelves(
  publications: LibraryPublication[],
  editionsByPublication: Record<string, LibraryEdition[]>,
): LibraryDiscoverShelf[] {
  const books = publications.flatMap((publication) => {
    const edition = editionsByPublication[publication.id]?.[0];
    return edition ? [{ publication, edition }] : [];
  });
  const assigned = new Set<string>();
  const shelves: LibraryDiscoverShelf[] = [];
  const recent = books
    .map((book) => ({ book, importedAt: importTimestamp(book.edition) }))
    .filter((item): item is { book: LibraryCatalogBook; importedAt: number } => item.importedAt !== null)
    .sort((a, b) => b.importedAt - a.importedAt || a.book.publication.title.localeCompare(b.book.publication.title))
    .slice(0, 8)
    .map(({ book }) => book);

  if (recent.length) {
    recent.forEach((book) => assigned.add(book.publication.id));
    shelves.push({ id: "recently-added", title: "Recently added", books: recent });
  }

  const bySubject = new Map<string, LibraryCatalogBook[]>();
  for (const book of books) {
    if (assigned.has(book.publication.id)) continue;
    const subject = book.publication.subjects.find((value) => value.trim());
    if (!subject) continue;
    const group = bySubject.get(subject) ?? [];
    group.push(book);
    bySubject.set(subject, group);
  }

  for (const [subject, subjectBooks] of [...bySubject.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (subjectBooks.length < 4) continue;
    subjectBooks.sort((a, b) => a.publication.title.localeCompare(b.publication.title));
    subjectBooks.forEach((book) => assigned.add(book.publication.id));
    shelves.push({ id: `subject:${subject}`, title: subject, subject, books: subjectBooks });
  }

  const remaining = books.filter((book) => !assigned.has(book.publication.id));
  if (remaining.length) {
    shelves.push({
      id: shelves.length ? "more-publications" : "all-publications",
      title: shelves.length ? "More publications" : "All publications",
      books: remaining.sort((a, b) => a.publication.title.localeCompare(b.publication.title)),
    });
  }

  return shelves;
}
