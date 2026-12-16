import type { PDFDocumentProxy } from "pdfjs-dist";

export type PdfOutlineEntry = { title: string; page: number; children: PdfOutlineEntry[] };

export async function readPdfOutline(pdf: PDFDocumentProxy, first: number, last: number): Promise<PdfOutlineEntry[]> {
  const outline = await pdf.getOutline();
  async function convert(items: NonNullable<typeof outline>): Promise<PdfOutlineEntry[]> {
    const entries: PdfOutlineEntry[] = [];
    for (const item of items) {
      const children = await convert(item.items ?? []);
      let page = 0;
      try {
        const dest = typeof item.dest === "string" ? await pdf.getDestination(item.dest) : item.dest;
        if (Array.isArray(dest) && dest.length) {
          const ref = dest[0];
          page = typeof ref === "number" ? ref + 1 : (await pdf.getPageIndex(ref)) + 1;
        }
      } catch { /* Invalid destinations do not prevent access to other bookmarks. */ }
      if (page >= first && page <= last) entries.push({ title: item.title || `Page ${page}`, page, children });
      else entries.push(...children);
    }
    return entries;
  }
  return convert(outline ?? []);
}
