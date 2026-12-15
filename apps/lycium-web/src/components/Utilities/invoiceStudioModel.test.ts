import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { blankInvoice, invoiceFilename, readInvoiceDraft, summarizeInvoice, type InvoiceDraft } from "./invoiceStudioModel";
import { buildInvoicePdf } from "./invoiceStudioPdf";

const sample: InvoiceDraft = {
  ...blankInvoice(), issuer: "Café Team", client: "North Studio",
  number: "INV-103", issued: "2026-12-14", due: "2027-01-07", tax: "8.25",
  items: [{ id: "1", description: "Consulting", quantity: "0.125", rate: "1.00" },
    { id: "2", description: "Design", quantity: "2", rate: "75.10" }],
};

describe("Invoice Studio", () => {
  it("rounds lines to cents, then applies tax once to the subtotal", () => {
    expect(summarizeInvoice(sample)).toMatchObject({ errors: [], lines: [13, 15020], subtotal: 15033, tax: 1240, total: 16273 });
  });
  it("distinguishes a zero rate from missing or invalid input", () => {
    for (const rate of ["", "-2", "12.999", "1e2", "1000000"]) {
      expect(summarizeInvoice({ ...sample, items: [{ ...sample.items[0]!, rate }] }).errors[0]).toMatch(/^Line 1/);
    }
    expect(summarizeInvoice({ ...sample, items: [{ ...sample.items[0]!, rate: "0" }] })).toMatchObject({ errors: [], total: 0 });
  });
  it("rejects invalid quantities and dates and accepts real leap dates", () => {
    const items = [{ ...sample.items[0]!, quantity: "0" }];
    expect(summarizeInvoice({ ...sample, items, issued: "2027-02-29", due: "2026-02-01" }).errors).toHaveLength(3);
    expect(summarizeInvoice({ ...sample, issued: "2028-02-29", due: "" }).errors).toEqual([]);
    expect(summarizeInvoice({ ...sample, tax: "100.01" }).errors[0]).toMatch(/tax percentage/);
  });
  it("restores structured drafts and rejects incompatible local storage", () => {
    expect(readInvoiceDraft(JSON.stringify(sample))).toEqual(sample);
    expect(() => readInvoiceDraft(JSON.stringify({ ...sample, items: [sample.items[0], sample.items[0]] }))).toThrow();
    expect(() => readInvoiceDraft(JSON.stringify({ ...sample, currency: "XXX" }))).toThrow();
    expect(invoiceFilename(" J/B #12 ")).toBe("invoice-J-B-12.pdf");
  });
  it("generates a one-page PDF and paginates long bills", async () => {
    const pdf = await PDFDocument.load(await buildInvoicePdf(sample));
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe("Invoice INV-103");
    const items = Array.from({ length: 50 }, (_, i) => ({ ...sample.items[1]!, id: String(i), description: "Extended invoice item ".repeat(7) }));
    const multi = await PDFDocument.load(await buildInvoicePdf({ ...sample, items, notes: "Thank you for your business." }));
    expect(multi.getPageCount()).toBeGreaterThan(2);
  });
  it("does not silently corrupt unsupported PDF lettering", async () => {
    await expect(buildInvoicePdf({ ...sample, client: "東京" })).rejects.toThrow(/unsupported characters/i);
  });
});
