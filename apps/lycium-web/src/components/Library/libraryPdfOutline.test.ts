import { describe, expect, it, vi } from "vitest";
import { resolveLibraryPdfOutline } from "./libraryPdfOutline";

describe("resolveLibraryPdfOutline", () => {
  it("resolves named and page-reference destinations while retaining hierarchy", async () => {
    const document = {
      getOutline: vi.fn().mockResolvedValue([
        { title: "Chapter One", dest: "chapter-one", items: [{ title: "A section", dest: [{ num: 2, gen: 0 }] }] },
      ]),
      getDestination: vi.fn().mockResolvedValue([{ num: 0, gen: 0 }]),
      getPageIndex: vi.fn().mockImplementation((reference: { num: number }) => Promise.resolve(reference.num)),
    };

    await expect(resolveLibraryPdfOutline(document as never, 20)).resolves.toEqual([
      { title: "Chapter One", page: 1, children: [{ title: "A section", page: 3, children: [] }] },
    ]);
  });

  it("keeps unresolved headings and rejects destinations outside the document", async () => {
    const document = {
      getOutline: vi.fn().mockResolvedValue([
        { title: "Unavailable", dest: "missing" },
        { title: "Outside", dest: [{ num: 30, gen: 0 }] },
      ]),
      getDestination: vi.fn().mockRejectedValue(new Error("not found")),
      getPageIndex: vi.fn().mockResolvedValue(30),
    };

    await expect(resolveLibraryPdfOutline(document as never, 20)).resolves.toEqual([
      { title: "Unavailable", page: null, children: [] },
      { title: "Outside", page: null, children: [] },
    ]);
  });
});
