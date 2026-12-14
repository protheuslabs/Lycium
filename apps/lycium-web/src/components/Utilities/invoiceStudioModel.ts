export const invoiceCurrencies = ["USD", "CAD", "EUR", "GBP", "AUD"] as const;
export type InvoiceCurrency = typeof invoiceCurrencies[number];
export type InvoiceItem = { id: string; description: string; quantity: string; rate: string };
export type InvoiceDraft = {
  number: string; issued: string; due: string; currency: InvoiceCurrency; tax: string;
  issuer: string; issuerDetails: string; client: string; clientDetails: string; notes: string;
  items: InvoiceItem[];
};
export const invoiceDraftStorageKey = "lycium-invoice-studio-v1";
export const maxInvoiceItems = 50;

export const invoiceFields = {
  number: 60, issued: 10, due: 10, tax: 6, issuer: 100, issuerDetails: 400,
  client: 100, clientDetails: 400, notes: 800,
} as const;
export function blankInvoiceItem(id: string): InvoiceItem {
  return { id, description: "", quantity: "1", rate: "" };
}
export function blankInvoice(): InvoiceDraft {
  return { number: "", issued: "", due: "", currency: "USD", tax: "",
    issuer: "", issuerDetails: "", client: "", clientDetails: "", notes: "",
    items: [blankInvoiceItem("first")] };
}

export function readInvoiceDraft(raw: string): InvoiceDraft {
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid invoice draft.");
  const value = parsed as Record<string, unknown>;
  for (const [key, limit] of Object.entries(invoiceFields)) {
    if (typeof value[key] !== "string" || value[key].length > limit) throw new Error("Invalid invoice details.");
  }
  if (!invoiceCurrencies.includes(value.currency as InvoiceCurrency)) throw new Error("Invalid invoice currency.");
  if (!Array.isArray(value.items) || value.items.length < 1 || value.items.length > maxInvoiceItems) throw new Error("Invalid line items.");
  const ids = new Set<string>();
  for (const item of value.items) {
    if (!item || typeof item.id !== "string" || !item.id || item.id.length > 100 || ids.has(item.id)
      || typeof item.description !== "string" || item.description.length > 200
      || typeof item.quantity !== "string" || item.quantity.length > 10
      || typeof item.rate !== "string" || item.rate.length > 10) throw new Error("Invalid invoice line.");
    ids.add(item.id);
  }
  return value as InvoiceDraft;
}

function fixed(input: string, digits: number, max: bigint): bigint | null {
  const value = input.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || value.length > 12) return null;
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > digits) return null;
  const scaled = BigInt((whole || "0") + fraction.padEnd(digits, "0"));
  return scaled <= max ? scaled : null;
}
export function invoiceRateMinor(input: string) {
  return Number(fixed(input, 2, 99999999n) ?? 0n);
}
function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.slice(0, 4) === "0000") return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function summarizeInvoice(draft: InvoiceDraft) {
  const errors: string[] = [];
  if (!draft.issuer.trim()) errors.push("Enter your name or business.");
  if (!draft.client.trim()) errors.push("Enter the client name.");
  if (!draft.number.trim()) errors.push("Enter an invoice number.");
  if (!isDate(draft.issued)) errors.push("Enter a valid issue date.");
  if (draft.due && (!isDate(draft.due) || draft.due < draft.issued)) errors.push("Enter a due date on or after the issue date.");
  const taxRate = draft.tax.trim() ? fixed(draft.tax, 2, 10000n) : 0n;
  if (taxRate === null) errors.push("Enter a tax percentage from 0 to 100, with up to 2 decimals.");
  let subtotalMinor = 0n;
  const lines = draft.items.map((item, index) => {
    const quantity = fixed(item.quantity, 3, 9999999n);
    const rate = fixed(item.rate, 2, 99999999n);
    if (!item.description.trim() || quantity === null || quantity === 0n || rate === null) {
      errors.push(`Line ${index + 1}: add a description, a positive quantity (up to 9,999.999), and a rate (up to 999,999.99).`);
      return null;
    }
    const amount = (quantity * rate + 500n) / 1000n;
    subtotalMinor += amount;
    return Number(amount);
  });
  const taxMinor = (subtotalMinor * (taxRate ?? 0n) + 5000n) / 10000n;
  return { errors, lines, subtotal: Number(subtotalMinor), tax: Number(taxMinor),
    total: Number(subtotalMinor + taxMinor), taxPercent: Number(taxRate ?? 0n) / 100 };
}
export function invoiceMoney(cents: number, currency: InvoiceCurrency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "code" }).format(cents / 100);
}
export function invoiceFilename(number: string) {
  const id = number.trim().replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return id ? `invoice-${id}.pdf` : "invoice.pdf";
}
