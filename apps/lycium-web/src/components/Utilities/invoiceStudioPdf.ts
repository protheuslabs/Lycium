import type { PDFFont, PDFPage } from "pdf-lib";
import { invoiceMoney, invoiceRateMinor, summarizeInvoice, type InvoiceDraft } from "./invoiceStudioModel";

const pageWidth = 595;
const pageHeight = 842;
const margin = 44;

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const result: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      if (line && font.widthOfTextAtSize(`${line} ${word}`, size) <= width) { line += " " + word; continue; }
      if (line) result.push(line);
      line = "";
      for (const character of word) {
        if (line && font.widthOfTextAtSize(line + character, size) > width) { result.push(line); line = ""; }
        line += character;
      }
    }
    result.push(line);
  }
  return result;
}

export async function buildInvoicePdf(draft: InvoiceDraft) {
  const totals = summarizeInvoice(draft);
  if (totals.errors.length) throw new Error(totals.errors[0]);
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.11, 0.17, 0.27);
  const muted = rgb(0.30, 0.35, 0.43);
  const accent = rgb(0.10, 0.28, 0.67);
  const pale = rgb(0.91, 0.94, 0.99);
  // Detect unsupported characters before generating a partially rendered invoice.
  for (const value of [draft.number, draft.issuer, draft.issuerDetails, draft.client, draft.clientDetails,
    draft.notes, ...draft.items.map(item => item.description)]) {
    try { regular.encodeText(value.replace(/[\r\n\t]/g, " ")); }
    catch { throw new Error("PDF download supports Latin text and common accents. Replace unsupported characters, then try again."); }
  }
  pdf.setTitle(`Invoice ${draft.number.trim()}`);
  let page: PDFPage;
  let y = 0;
  const right = pageWidth - margin;
  const money = (cents: number) => invoiceMoney(cents, draft.currency).replace(/\u00a0/g, " ");
  const write = (value: string, x: number, at: number, font = regular, size = 10, color = ink) => {
    page.drawText(value, { x, y: at, size, font, color });
  };
  const rightWrite = (value: string, x: number, at: number, font = regular, size = 10) =>
    write(value, x - font.widthOfTextAtSize(value, size), at, font, size);
  function nextPage() {
    page = pdf.addPage([pageWidth, pageHeight]);
    y = pageHeight - 62;
    write("INVOICE", margin, y, bold, 28, accent);
    rightWrite(pdf.getPageCount() === 1 ? draft.currency : `${draft.currency} / continued`, right, y, bold, 10);
    y -= 29;
    for (const line of wrap(`Invoice #${draft.number.trim()}`, bold, 12, right - margin)) {
      write(line, margin, y, bold, 12); y -= 15;
    }
    y -= 7;
  }
  function tableHead() {
    page.drawRectangle({ x: margin, y: y - 8, width: right - margin, height: 24, color: pale });
    write("Description", margin + 8, y, bold);
    rightWrite("Qty", right - 181, y, bold);
    rightWrite("Rate", right - 91, y, bold);
    rightWrite("Amount", right - 7, y, bold);
    y -= 26;
  }
  nextPage();
  write(`Issued ${draft.issued}`, margin, y, regular, 10, muted);
  if (draft.due) rightWrite(`Due ${draft.due}`, right, y);
  y -= 33;

  const second = pageWidth / 2 + 12;
  const party = (title: string, name: string, details: string, x: number) => {
    let cursor = y;
    write(title, x, cursor, bold, 9, muted); cursor -= 16;
    for (const line of wrap(name.trim(), bold, 12, 231)) { write(line, x, cursor, bold, 12); cursor -= 15; }
    if (details.trim()) for (const line of wrap(details.trim(), regular, 10, 231)) {
      write(line, x, cursor, regular, 10, muted); cursor -= 13;
    }
    return cursor;
  };
  // Very tall addresses can otherwise overrun the page before the line table.
  const partyRows = (value: string) => wrap(value.trim(), regular, 10, 231).length;
  if (partyRows(draft.issuerDetails) > 18 || partyRows(draft.clientDetails) > 18) {
    throw new Error("Keep each address or contact block to 18 printed lines or fewer.");
  }
  y = Math.min(party("FROM", draft.issuer, draft.issuerDetails, margin),
    party("BILL TO", draft.client, draft.clientDetails, second)) - 24;
  tableHead();

  draft.items.forEach((item, index) => {
    const lines = wrap(item.description.trim(), regular, 10, 248);
    const height = 12 * lines.length + 12;
    if (y - height < 57) { nextPage(); tableHead(); }
    lines.forEach((line, i) => write(line, margin + 8, y - i * 12));
    rightWrite(item.quantity.trim(), right - 181, y);
    rightWrite(money(invoiceRateMinor(item.rate)), right - 91, y, regular, 9);
    rightWrite(money(totals.lines[index] ?? 0), right - 7, y, bold, 9);
    y -= height;
    page.drawLine({ start: { x: margin, y: y + 6 }, end: { x: right, y: y + 6 }, thickness: 0.5, color: pale });
  });
  if (y < 163) nextPage();
  y -= 16;
  write("Subtotal", right - 236, y);
  rightWrite(money(totals.subtotal), right, y);
  y -= 19;
  write(`Tax (${totals.taxPercent}%)`, right - 236, y);
  rightWrite(money(totals.tax), right, y);
  y -= 24;
  write("Total due", right - 236, y, bold, 13, accent);
  rightWrite(money(totals.total), right, y, bold, 13);
  y -= 37;
  if (draft.notes.trim()) {
    if (y < 75) nextPage();
    write("NOTES & PAYMENT INSTRUCTIONS", margin, y, bold, 9, muted);
    y -= 16;
    for (const line of wrap(draft.notes.trim(), regular, 10, right - margin)) {
      if (y < 53) nextPage();
      write(line, margin, y); y -= 13;
    }
  }
  pdf.getPages().forEach((sheet, index) => sheet.drawText(`Page ${index + 1} of ${pdf.getPageCount()}`,
    { x: margin, y: 30, size: 8, font: regular, color: muted }));
  return pdf.save();
}
