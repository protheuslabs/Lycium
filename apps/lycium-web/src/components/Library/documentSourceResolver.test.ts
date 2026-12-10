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
});
