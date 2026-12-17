export type PdfErrorCode = "encrypted" | "signed" | "corrupt" | "unsupported" | "range";

export class PdfInspectionError extends Error {
  readonly code: PdfErrorCode;
  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = "PdfInspectionError";
    this.code = code;
  }
}

export type PdfPageSummary = {
  pageIndex: number;
  widthPt: number;
  heightPt: number;
  rotation: number;
};

export type PdfDocumentInspection = {
  name: string;
  byteLength: number;
  pageCount: number;
  title: string;
  hasDigitalSignatures: boolean;
  pages: PdfPageSummary[];
};

export type PdfPageOperation = {
  pageIndex: number;
  rotationDelta?: 0 | 90 | 180 | 270;
};

export type PdfMutationResult = {
  bytes: Uint8Array;
  pageCount: number;
  warnings: string[];
};

const MAX_PDF_BYTES = 100 * 1024 * 1024;

async function loadPdfLib() {
  return import("pdf-lib");
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 8) return false;
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return head.includes("%PDF-");
}

function detectDigitalSignatureMarkers(bytes: Uint8Array): boolean {
  // Digital signatures in PDFs carry /Type /Sig or /ByteRange inside dictionary objects.
  const limit = Math.min(bytes.byteLength, 4 * 1024 * 1024);
  const sample = new TextDecoder("latin1").decode(bytes.subarray(0, limit));
  const tailSample = bytes.byteLength > limit ? new TextDecoder("latin1").decode(bytes.subarray(bytes.byteLength - limit)) : "";
  const combined = `${sample}\n${tailSample}`;
  return /\/Type\s*\/Sig\b/.test(combined) || (/\/ByteRange\s*\[/.test(combined) && /\/Contents\s*</.test(combined));
}

async function openValidatedPdf(
  bytes: Uint8Array,
  name: string,
  allowUnsignedDerivative: boolean,
) {
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfInspectionError("unsupported", `${name} exceeds the 100 MB browser PDF processing limit.`);
  }
  if (!hasPdfHeader(bytes)) {
    throw new PdfInspectionError("corrupt", `${name} does not start with a valid %PDF header.`);
  }
  const hasSignatures = detectDigitalSignatureMarkers(bytes);
  if (hasSignatures && !allowUnsignedDerivative) {
    throw new PdfInspectionError(
      "signed",
      `${name} contains digital signature markers. Confirm creating an unsigned derivative copy before modifying it.`,
    );
  }
  const { PDFDocument, EncryptedPDFError } = await loadPdfLib();
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false, throwOnInvalidObject: true });
    if (doc.isEncrypted) {
      throw new PdfInspectionError("encrypted", `${name} is password-encrypted or permissions-locked and cannot be modified here.`);
    }
    return { doc, hasSignatures };
  } catch (error) {
    if (error instanceof PdfInspectionError) throw error;
    if (error instanceof EncryptedPDFError || /encrypt/i.test(error instanceof Error ? error.message : "")) {
      throw new PdfInspectionError("encrypted", `${name} is encrypted and cannot be reorganized without decrypting it first.`);
    }
    throw new PdfInspectionError(
      "corrupt",
      `Could not parse ${name}: ${error instanceof Error ? error.message : "unsupported or damaged PDF structure."}`,
    );
  }
}

/** Parses 1-based expressions like "1-3, 5, 8-6" into ordered 0-based page indices. */
export function parsePageRanges(expression: string, pageCount: number): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new PdfInspectionError("range", "Document must contain at least one page.");
  }
  const clean = expression.trim();
  if (!clean) return Array.from({ length: pageCount }, (_, i) => i);

  const indices: number[] = [];
  for (const part of clean.split(",")) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
        throw new PdfInspectionError("range", `Page range "${token}" is outside 1–${pageCount}.`);
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        indices.push(p - 1);
      }
      continue;
    }
    if (/^\d+$/.test(token)) {
      const page = Number(token);
      if (page < 1 || page > pageCount) {
        throw new PdfInspectionError("range", `Page ${page} is outside 1–${pageCount}.`);
      }
      indices.push(page - 1);
      continue;
    }
    throw new PdfInspectionError("range", `Invalid page range token "${token}". Use forms like "1-3, 5".`);
  }
  if (!indices.length) throw new PdfInspectionError("range", "Select at least one page.");
  return indices;
}

export type PdfOrganizedPageSelection = {
  pageIndex: number;
  included: boolean;
};

/** Resolve the split selection from the current arranged order, intersected with the optional 1-based range filter. */
export function resolveOrganizedPdfPageSelection(
  pages: readonly PdfOrganizedPageSelection[],
  rangeExpression: string,
  pageCount: number,
): number[] {
  const range = rangeExpression.trim()
    ? new Set(parsePageRanges(rangeExpression, pageCount))
    : null;
  const selected = pages
    .filter(page => page.included && (!range || range.has(page.pageIndex)))
    .map(page => page.pageIndex);
  if (!selected.length) {
    throw new PdfInspectionError("range", "The range contains no included pages. Keep at least one page in the selected range.");
  }
  return selected;
}

export async function inspectPdfBytes(bytes: Uint8Array, name = "document.pdf"): Promise<PdfDocumentInspection> {
  const { doc, hasSignatures } = await openValidatedPdf(bytes, name, true);
  const pages = doc.getPages().map((page, pageIndex) => {
    const { width, height } = page.getSize();
    return {
      pageIndex,
      widthPt: Math.round(width),
      heightPt: Math.round(height),
      rotation: page.getRotation().angle,
    };
  });
  return {
    name,
    byteLength: bytes.byteLength,
    pageCount: pages.length,
    title: doc.getTitle() ?? "",
    hasDigitalSignatures: hasSignatures,
    pages,
  };
}

/** Merges multiple validated PDFs into one new derivative PDF document. */
export async function mergePdfDocuments(
  sources: ReadonlyArray<{ name: string; bytes: Uint8Array; allowUnsignedDerivative?: boolean }>,
): Promise<PdfMutationResult> {
  if (!sources.length) throw new PdfInspectionError("range", "Add at least one PDF file to merge.");
  const { PDFDocument } = await loadPdfLib();
  const output = await PDFDocument.create();
  const warnings: string[] = [];

  for (const src of sources) {
    const { doc, hasSignatures } = await openValidatedPdf(src.bytes, src.name, Boolean(src.allowUnsignedDerivative));
    if (hasSignatures) warnings.push(`${src.name} contained digital signature metadata that was excluded from this merged copy.`);
    const copied = await output.copyPages(doc, doc.getPageIndices());
    copied.forEach(page => output.addPage(page));
  }

  output.setProducer("Lycium PDF Organizer (derivative)");
  const bytes = await output.save();
  return { bytes, pageCount: output.getPageCount(), warnings };
}

/** Reorders, subsets, or rotates pages of a single PDF into a new derivative PDF. */
export async function transformPdfPages(
  source: { name: string; bytes: Uint8Array; allowUnsignedDerivative?: boolean },
  operations: readonly PdfPageOperation[],
): Promise<PdfMutationResult> {
  if (!operations.length) throw new PdfInspectionError("range", "Include at least one page in the output document.");
  const { PDFDocument, degrees } = await loadPdfLib();
  const { doc, hasSignatures } = await openValidatedPdf(source.bytes, source.name, Boolean(source.allowUnsignedDerivative));
  const total = doc.getPageCount();
  for (const op of operations) {
    if (!Number.isInteger(op.pageIndex) || op.pageIndex < 0 || op.pageIndex >= total) {
      throw new PdfInspectionError("range", `Page ${op.pageIndex + 1} does not exist in ${source.name}.`);
    }
  }

  const output = await PDFDocument.create();
  const copied = await output.copyPages(doc, operations.map(op => op.pageIndex));
  copied.forEach((page, idx) => {
    const delta = operations[idx]!.rotationDelta ?? 0;
    if (delta) {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + delta) % 360));
    }
    output.addPage(page);
  });

  output.setProducer("Lycium PDF Organizer (derivative)");
  const bytes = await output.save();
  const warnings = hasSignatures
    ? [`${source.name} contained digital signature metadata that was excluded from this modified copy.`]
    : [];
  return { bytes, pageCount: output.getPageCount(), warnings };
}

export async function splitPdfDocument(
  source: { name: string; bytes: Uint8Array; allowUnsignedDerivative?: boolean },
  groups: ReadonlyArray<{ label: string; pageIndices: number[] }>,
): Promise<Array<{ label: string; bytes: Uint8Array; pageCount: number; warnings: string[] }>> {
  const results: Array<{ label: string; bytes: Uint8Array; pageCount: number; warnings: string[] }> = [];
  for (const group of groups) {
    const transformed = await transformPdfPages(
      source,
      group.pageIndices.map(pageIndex => ({ pageIndex })),
    );
    results.push({ label: group.label, ...transformed });
  }
  return results;
}
