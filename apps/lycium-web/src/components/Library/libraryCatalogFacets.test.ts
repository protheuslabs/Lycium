import { describe, expect, it } from "vitest";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { matchesCatalogFacets, type CatalogFacets } from "./libraryCatalogFacets";

const facets: CatalogFacets = { publicationType: "", academicLevel: "", language: "", publisher: "", author: "", license: "", format: "", year: "", availability: "" };
const book = { id: "a", subjects: ["Chemistry"], authors: ["A"], publisher: "Press", language: "en", license: { name: "CC BY" } } as LibraryPublication;
const edition = { id: "e", publishedAt: "2022-01-01", originalDocumentPath: "book.pdf", assets: [], content: [], importReport: {} } as unknown as LibraryEdition;

describe("catalog facet matching", () => {
  it("applies subject, format, year and availability together", () => {
    const filters = { ...facets, format: "PDF", year: "2022", availability: "Read in Lycium" };
    expect(matchesCatalogFacets(book, [edition], filters, "Chemistry")).toBe(true);
    expect(matchesCatalogFacets(book, [edition], filters, "Physics")).toBe(false);
    expect(matchesCatalogFacets(book, [edition], { ...filters, author: "B" }, "Chemistry")).toBe(false);
    expect(matchesCatalogFacets(book, [edition], { ...filters, year: "2023" }, "Chemistry")).toBe(false);
  });
});
