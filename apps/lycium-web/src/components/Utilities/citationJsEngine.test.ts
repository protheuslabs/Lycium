import { describe, expect, it } from "vitest";
import { exportCslBibliography, formatCslCitation, toCslItem } from "./citationJsEngine";
import type { CitationInput } from "./AcademicAdvancedUtilityModel";

const book: CitationInput = { id: "book-1", type: "book", authors: "Lovelace, Ada; Alan Turing", title: "Notes on the Analytical Engine", year: "1843", publisher: "Scientific Memoirs", url: "https://example.org", isbn: "9780000000002" };
const article: CitationInput = { id: "article-1", type: "article-journal", authors: "Merton, Robert K.", title: "The Matthew Effect in Science", year: "1968", containerTitle: "Science", volume: "159", issue: "3810", pages: "56-63", doi: "10.1126/science.159.3810.56", url: "https://doi.org/10.1126/science.159.3810.56" };

describe("Citation.js CSL pipeline", () => {
  it("formats APA, MLA, and Chicago through the registered CSL styles", () => {
    expect(formatCslCitation(book, "APA")).toContain("Lovelace, A.");
    expect(formatCslCitation(book, "MLA")).toContain("Lovelace, Ada");
    expect(formatCslCitation(book, "Chicago")).toContain("1843");
    expect(formatCslCitation({ ...book, type: "webpage", containerTitle: "Lycium" }, "APA")).toContain("Lycium");
  });

  it("retains rich journal fields in the shared CSL item and bibliography exports", () => {
    expect(toCslItem(article)).toMatchObject({ type: "article-journal", "container-title": "Science", volume: "159", issue: "3810", page: "56-63", DOI: article.doi });
    expect(exportCslBibliography([article], "BibTeX")).toContain("@article");
    expect(exportCslBibliography([article], "BibTeX")).toContain("doi = {10.1126/science.159.3810.56}");
    expect(exportCslBibliography([article], "RIS")).toContain("TY  - JOUR");
    expect(exportCslBibliography([article], "RIS")).toContain("DO  - 10.1126/science.159.3810.56");
    expect(exportCslBibliography([book], "MLA")).toContain("Lovelace");
    expect(() => exportCslBibliography([], "RIS")).toThrow("Select at least one");
  });
});

it("formats a literal organizational author without turning its words into personal initials", () => {
  const report = { ...book, authors:"org: World Health Organization" };
  expect(toCslItem(report).author).toEqual([{literal:"World Health Organization"}]);
  expect(formatCslCitation(report,"APA")).toContain("World Health Organization. (1843)");
});

it("formats journal and web metadata with Chicago and MLA respectively", () => {
  const input: CitationInput = { type: "article-journal", authors: "Ada Lovelace", title: "Notes on the Analytical Engine", year: "1843", publisher: "Scientific Memoirs", containerTitle: "Journal of Test Studies", volume: "12", issue: "3", pages: "41-50", doi: "10.1000/example" };
  expect(formatCslCitation(input, "Chicago")).toContain("Journal of Test Studies");
  expect(formatCslCitation(input, "Chicago")).toContain("12");
  expect(formatCslCitation(input, "Chicago")).toContain("41–50");
  expect(formatCslCitation({...input,pages:"123-129"}, "Chicago")).toContain("123–29");
  expect(formatCslCitation({...input, type:"webpage",containerTitle:"Lycium Learning",url:"https://example.org/learning"}, "MLA")).toContain("Lycium Learning");
});
