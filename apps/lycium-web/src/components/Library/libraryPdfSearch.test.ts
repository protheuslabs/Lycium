import { describe, expect, it, vi } from "vitest";
import { searchPdfDocument, type SearchablePdfDocument } from "./libraryPdfSearch";

function makeDocument(pages: string[]): SearchablePdfDocument {
  return {
    getPage: vi.fn(async (pageNumber: number) => ({
      getTextContent: async () => ({ items: [{ str: pages[pageNumber - 1] ?? "" }] }),
    })),
  };
}

describe("searchPdfDocument", () => {
  it("finds case-insensitive matches across a bounded page range", async () => {
    const document = makeDocument(["Calculus introduction", "A chemistry text", "CALCULUS review"]);
    const progress = vi.fn();

    await expect(searchPdfDocument(document, " calculus ", { firstPage: 2, lastPage: 3, onProgress: progress }))
      .resolves.toEqual([3]);
    expect(progress).toHaveBeenLastCalledWith(2, 2);
    expect(document.getPage).toHaveBeenCalledTimes(2);
  });

  it("returns null when a newer search cancels the current scan", async () => {
    const document = makeDocument(["match", "match", "match"]);
    let checkedPages = 0;

    await expect(searchPdfDocument(document, "match", {
      firstPage: 1,
      lastPage: 3,
      isCancelled: () => checkedPages > 0,
      onProgress: () => { checkedPages += 1; },
    })).resolves.toBeNull();
    expect(document.getPage).toHaveBeenCalledTimes(1);
  });

  it("reuses the bounded recent-page cache for repeated searches", async () => {
    const document = makeDocument(Array.from({ length: 60 }, (_, index) => `topic ${index + 1}`));

    await searchPdfDocument(document, "topic", { firstPage: 1, lastPage: 60 });
    await searchPdfDocument(document, "topic", { firstPage: 13, lastPage: 60 });

    expect(document.getPage).toHaveBeenCalledTimes(60);
  });
});
