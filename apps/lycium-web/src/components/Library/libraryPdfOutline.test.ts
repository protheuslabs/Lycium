import { describe, expect, it } from "vitest";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { readPdfOutline } from "./libraryPdfOutline";

describe("PDF outline", () => {
  it("resolves named and referenced destinations and respects excerpt bounds", async () => {
    const pdf = {
      getOutline: async () => [
        { title: "Outside", dest: [0], items: [
          { title: "Chapter", dest: "chapter", items: [{ title: "Section", dest: [{ num: 7 }], items: [] }] },
        ] },
        { title: "Broken", dest: "missing", items: [] },
      ],
      getDestination: async (name: string) => name === "chapter" ? [2] : null,
      getPageIndex: async () => 3,
    } as unknown as PDFDocumentProxy;
    expect(await readPdfOutline(pdf, 2, 5)).toEqual([
      { title: "Chapter", page: 3, children: [{ title: "Section", page: 4, children: [] }] },
    ]);
  });
});
