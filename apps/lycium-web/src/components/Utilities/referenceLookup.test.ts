import { describe, expect, it, vi } from "vitest";
import { lookupReferenceMetadata, normalizeDoiInput, normalizeIsbnInput } from "./referenceLookup";

describe("reference identifier lookup", () => {
  it("normalizes DOI and ISBN identifier text", () => {
    expect(normalizeDoiInput("https://doi.org/10.1126/science.159.3810.56")).toBe("10.1126/science.159.3810.56");
    expect(normalizeDoiInput("doi: 10.1000/xyz")).toBe("10.1000/xyz");
    expect(normalizeIsbnInput("978-0-306-40615-7")).toBe("9780306406157");
  });

  it("maps Crossref article metadata into an editable journal reference", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ message: { title: ["An article"], author: [{ given: "Ada", family: "Lovelace" }], publisher: "Science Press", URL: "https://doi.org/10.1000/example", DOI: "10.1000/example", "container-title": ["Journal of Tests"], volume: "8", issue: "2", page: "30-39", "published-print": { "date-parts": [[2024, 2, 1]] } } }), { status: 200 }));
    await expect(lookupReferenceMetadata("https://doi.org/10.1000/example", fetcher)).resolves.toMatchObject({ sourceType: "article-journal", authors: "Lovelace, Ada", title: "An article", year: "2024", publisher: "Science Press", containerTitle: "Journal of Tests", volume: "8", issue: "2", pages: "30-39" });
    expect(fetcher).toHaveBeenCalledWith("https://api.crossref.org/works/10.1000/example", expect.objectContaining({ headers: { Accept: "application/json" } }));
  });

  it("maps Open Library ISBN data into an editable book reference", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL) => new Response(JSON.stringify({ "ISBN:9780306406157": { title: "A Book", authors: [{ name: "A. Author" }], publishers: [{ name: "Open Press" }], publish_date: "2020", url: "https://openlibrary.org/books/OL1M" } }), { status: 200 }));
    await expect(lookupReferenceMetadata("978-0-306-40615-7", fetcher)).resolves.toMatchObject({ sourceType: "book", authors: "A. Author", title: "A Book", year: "2020", publisher: "Open Press", isbn: "9780306406157" });
    expect(fetcher.mock.calls[0]?.[0]).toContain("openlibrary.org/api/books?");
  });

  it("reports unsupported identifiers and HTTP lookup failures with manual-entry guidance", async () => {
    await expect(lookupReferenceMetadata("not an ISBN or DOI", vi.fn())).rejects.toThrow("Nothing was sent");
    await expect(lookupReferenceMetadata("10.1000/missing", vi.fn(async () => new Response("", { status: 404 })))).rejects.toThrow("No metadata record was found");
  });
});
