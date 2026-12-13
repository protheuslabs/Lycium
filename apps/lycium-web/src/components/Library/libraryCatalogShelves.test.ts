import { describe, expect, it } from "vitest";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { buildLibraryDiscoverShelves } from "./libraryCatalogShelves";

function fixture(count: number, subject = "Mathematics", importedAt?: string) {
  const publications = Array.from({ length: count }, (_, index) => ({
    id: `book-${index}`,
    title: `Book ${index}`,
    authors: [],
    publisher: "Open Press",
    language: "en",
    subjects: [subject],
    sourceUrl: "https://example.org/book",
    license: { name: "CC BY 4.0", identifier: "CC-BY-4.0", url: "https://creativecommons.org/licenses/by/4.0/", attribution: "Open Press" },
    editionIds: [`edition-${index}`],
  })) as LibraryPublication[];
  const editions = Object.fromEntries(publications.map((publication, index) => [publication.id, [{
    id: `edition-${index}`,
    publicationId: publication.id,
    version: "1",
    language: "en",
    sourceUrl: publication.sourceUrl,
    importedAt,
    assets: [],
    content: [],
    importReport: { status: "complete", nodeCount: 0, passageCount: 0, assetCount: 0, warnings: [] },
  } as LibraryEdition]]));
  return { publications, editions };
}

describe("buildLibraryDiscoverShelves", () => {
  it("uses actual import timestamps for the recently added shelf", () => {
    const { publications, editions } = fixture(2, "Mathematics", "2026-12-11T12:00:00Z");
    const shelves = buildLibraryDiscoverShelves(publications, editions);
    expect(shelves[0]?.title).toBe("Recently added");
    expect(shelves[0]?.books).toHaveLength(2);
    expect(shelves).toHaveLength(1);
  });

  it("does not treat non-date import labels as recently added", () => {
    const { publications, editions } = fixture(2, "Chemistry", "reproducible-local-import");
    expect(buildLibraryDiscoverShelves(publications, editions)).toEqual([
      expect.objectContaining({ title: "All publications", books: expect.any(Array) }),
    ]);
  });

  it("only creates a subject shelf when it has enough titles", () => {
    const { publications, editions } = fixture(3, "Literature");
    const shelves = buildLibraryDiscoverShelves(publications, editions);
    expect(shelves.map((shelf) => shelf.title)).toEqual(["All publications"]);
  });

  it("keeps each publication in exactly one visible shelf", () => {
    const { publications, editions } = fixture(10, "Computer Science", "2026-12-11T12:00:00Z");
    const shelves = buildLibraryDiscoverShelves(publications, editions);
    const ids = shelves.flatMap((shelf) => shelf.books.map((book) => book.publication.id));
    expect(ids).toHaveLength(new Set(ids).size);
    expect(ids).toHaveLength(publications.length);
  });
});
