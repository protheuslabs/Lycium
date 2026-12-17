import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  inspectPdfBytes,
  mergePdfDocuments,
  parsePageRanges,
  resolveOrganizedPdfPageSelection,
  PdfInspectionError,
  splitPdfDocument,
  transformPdfPages,
} from "./pdfMutation";

async function makeSamplePdf(pageCount: number, title = "Sample"): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([300 + i * 20, 400]);
    page.drawText(`Page ${i + 1}`, { x: 40, y: 340 });
  }
  return doc.save();
}

describe("pdfMutation primitive (SVC-06B)", () => {
  it("inspects page dimensions, merges documents cleanly, and creates derivatives", async () => {
    const a = await makeSamplePdf(2, "First");
    const b = await makeSamplePdf(3, "Second");
    const infoA = await inspectPdfBytes(a, "a.pdf");
    expect(infoA.pageCount).toBe(2);
    expect(infoA.title).toBe("First");
    expect(infoA.hasDigitalSignatures).toBe(false);

    const merged = await mergePdfDocuments([
      { name: "a.pdf", bytes: a },
      { name: "b.pdf", bytes: b },
    ]);
    expect(merged.pageCount).toBe(5);
    const inspectedMerged = await inspectPdfBytes(merged.bytes, "merged.pdf");
    expect(inspectedMerged.pageCount).toBe(5);
  });

  it("parses page ranges, reorders, rotates, and splits PDFs", async () => {
    expect(parsePageRanges("1-2, 4, 3", 4)).toEqual([0, 1, 3, 2]);
    expect(() => parsePageRanges("1-9", 4)).toThrow(PdfInspectionError);

    const src = await makeSamplePdf(4);
    const transformed = await transformPdfPages(
      { name: "doc.pdf", bytes: src },
      [
        { pageIndex: 2, rotationDelta: 90 },
        { pageIndex: 0, rotationDelta: 180 },
      ],
    );
    const info = await inspectPdfBytes(transformed.bytes);
    expect(info.pageCount).toBe(2);
    expect(info.pages[0]?.rotation).toBe(90);
    expect(info.pages[1]?.rotation).toBe(180);

    const parts = await splitPdfDocument(
      { name: "doc.pdf", bytes: src },
      [
        { label: "part-1", pageIndices: [0, 1] },
        { label: "part-2", pageIndices: [2, 3] },
      ],
    );
    expect(parts.map(p => p.pageCount)).toEqual([2, 2]);
  });

  it("splits only included pages in the current arranged order while applying the range filter", () => {
    const arranged = [
      { pageIndex: 0, included: false },
      { pageIndex: 2, included: true },
      { pageIndex: 1, included: true },
    ];
    expect(resolveOrganizedPdfPageSelection(arranged, "1-3", 3)).toEqual([2, 1]);
    expect(resolveOrganizedPdfPageSelection(arranged, "2-3", 3)).toEqual([2, 1]);
    expect(() => resolveOrganizedPdfPageSelection(arranged, "1", 3)).toThrow(/no included pages/i);
  });

  it("explicitly rejects corrupted files and warns/blocks signed PDFs unless confirmed", async () => {
    await expect(inspectPdfBytes(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), "bad.pdf")).rejects.toMatchObject({
      code: "corrupt",
    });

    const signedLike = new TextEncoder().encode("%PDF-1.7\n1 0 obj<< /Type /Sig /ByteRange [0 1 2 3] /Contents <00> >>endobj\n");
    await expect(mergePdfDocuments([{ name: "signed.pdf", bytes: signedLike }])).rejects.toMatchObject({
      code: "signed",
    });
  });
});
