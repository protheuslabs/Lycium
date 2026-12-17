import { describe, expect, it } from "vitest";
import type { LibraryEdition } from "@lycium/contracts";
import { hasNormalizedContent, resolveEditionDocumentSource } from "./documentSourceResolver";

function makeEdition(overrides: Partial<LibraryEdition> = {}): LibraryEdition {
  return {
    id: "ed-1",
    publicationId: "pub-1",
    version: "1.0",
    sourceUrl: "https://example.org/book",
    language: "en",
    assets: [],
    content: [],
    importReport: {
      status: "complete",
      nodeCount: 0,
      passageCount: 0,
      assetCount: 0,
      sourcePageCount: 10,
      warnings: [],
    },
    ...overrides,
  };
}

describe("documentSourceResolver", () => {
  it("recognizes managed EPUB originals", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    const resolved = resolveEditionDocumentSource(makeEdition({ originalDocumentPath: "supabase:library-public/pub-1/ed-1/book.epub" }));
    expect(resolved).toMatchObject({ kind: "managed", format: "epub" });
  });
  it("resolves managed supabase paths", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    const edition = makeEdition({ originalDocumentPath: "supabase:library-public/pub-1/ed-1/book.pdf" });
    const resolved = resolveEditionDocumentSource(edition);
    expect(resolved?.kind).toBe("managed");
    expect(resolved?.provider).toBe("Lycium");
    expect(resolved?.url).toContain("book.pdf");
  });

  it("resolves external HTTPS URLs without local storage", () => {
    const edition = {
      ...makeEdition(),
      externalSource: {
        url: "https://library.oapen.org/bitstream/handle/20.500.12657/12345/book.pdf",
        provider: "OAPEN",
        format: "pdf" as const,
        licenseName: "CC BY 4.0",
      },
    };
    const resolved = resolveEditionDocumentSource(edition);
    expect(resolved).toMatchObject({
      kind: "external_http",
      provider: "OAPEN",
      format: "pdf",
      licenseName: "CC BY 4.0",
    });
  });

  it("uses full-file PDF.js delivery when range headers are not browser-readable", () => {
    const edition = {
      ...makeEdition(),
      externalSource: { url: "https://example.org/book.pdf", deliveryMode: "pdfjs_full" as const },
    };
    expect(resolveEditionDocumentSource(edition)).toMatchObject({ kind: "external_http", disableRange: true });
  });

  it("keeps non-CORS documents federated and never routes them into PDF.js", () => {
    const edition = {
      ...makeEdition(),
      externalSource: { url: "https://example.org/book.pdf", provider: "Open Textbook Library", deliveryMode: "federated" as const },
    };
    expect(resolveEditionDocumentSource(edition)).toMatchObject({ kind: "federated", provider: "Open Textbook Library" });
  });

  it("detects metadata-only editions with no normalized content", () => {
    const metadataOnly = makeEdition({ content: [] });
    expect(hasNormalizedContent(metadataOnly)).toBe(false);

    const withContent = makeEdition({
      content: [{ id: "ch-1", kind: "chapter", title: "Chapter 1", stableAnchor: "ch-1", contentPath: "ch1.json" }],
    });
    expect(hasNormalizedContent(withContent)).toBe(true);
  });

  it("rejects insecure plain http:// external URLs", () => {
    const insecure = {
      ...makeEdition(),
      externalSource: {
        url: "http://example.org/insecure.pdf",
        provider: "Test",
        format: "pdf" as const,
      },
    };
    expect(resolveEditionDocumentSource(insecure)).toBeNull();
  });

  it("allows only the explicitly marked loopback torrent gateway endpoint", () => {
    const edition = {
      ...makeEdition(),
      externalSource: {
        url: "http://127.0.0.1:8765/v1/documents/intro-stats.pdf",
        provider: "Local Library Gateway",
        deliveryMode: "torrent_gateway" as const,
      },
    };
    expect(resolveEditionDocumentSource(edition)).toMatchObject({
      kind: "torrent_gateway",
      url: edition.externalSource.url,
      format: "pdf",
    });
  });

  it("does not allow the gateway marker to target arbitrary local or remote services", () => {
    const makeGatewayEdition = (url: string) => ({
      ...makeEdition(),
      externalSource: { url, deliveryMode: "torrent_gateway" as const },
    });
    expect(resolveEditionDocumentSource(makeGatewayEdition("http://127.0.0.1:8000/admin"))).toBeNull();
    expect(resolveEditionDocumentSource(makeGatewayEdition("http://192.168.1.5:8765/v1/documents/book.pdf"))).toBeNull();
    expect(resolveEditionDocumentSource(makeGatewayEdition("https://example.org/v1/documents/book.pdf"))).toBeNull();
  });
});
