import { describe, expect, it, vi } from "vitest";
import { createSupabaseLibraryRepository } from "./supabaseLibraryRepository";

const license = { identifier: "CC-BY-4.0", name: "CC BY 4.0", attribution: "Test attribution" };
const publication = { id: "pub-1", title: "Public Chemistry", description: "A chemistry textbook.", publication_type: "textbook", authors: ["A. Author"], editors: [], publisher: "Test Press", subjects: ["Chemistry"], tags: [], language: "en", source_url: "https://example.test/book", license, external_identifiers: [], status: "published" };
const edition = { id: "edition-1", publication_id: "pub-1", version: "1", source_url: "https://example.test/book", language: "en", import_report: { status: "complete", nodeCount: 1, passageCount: 1, assetCount: 1, warnings: [] }, is_current: true, status: "published" };
const node = { id: "node-1", edition_id: "edition-1", parent_node_id: null, stable_anchor: "section-1", title: "Atomic structure", kind: "chapter", sort_order: 0, source_page: 12, source_url: "https://example.test/book", license, blocks: [{ id: "b1", type: "paragraph", text: "Atomic content." }] };
const passage = { id: "passage-1", edition_id: "edition-1", content_node_id: "node-1", stable_anchor: "section-1", passage_text: "Atomic content is searchable.", source_page: 4, source_url: "https://example.test/book", attribution: "Test attribution", license, status: "published" };
const asset = { id: "asset-1", edition_id: "edition-1", content_node_id: "node-1", asset_kind: "original-document", storage_bucket: "library-public", storage_path: "pub-1/edition-1/book.pdf", media_type: "application/pdf", content_sha256: "a".repeat(64), file_size_bytes: 1, attribution: "Test attribution", license, access_level: "public", status: "published" };

function makeRepository(overrides: { asset?: unknown } = {}) {
  const selectedAsset = overrides.asset ?? asset;
  const calls: Array<{ url: URL; init?: RequestInit }> = [];
  const fetcher: typeof fetch = vi.fn(async (input, init) => {
    const url = new URL(String(input)); calls.push({ url, init });
    const table = url.pathname.split("/").at(-1);
    if (table === "search_library") return Response.json([{ publication, edition, node: { ...node, blocks: [] }, passage, score: 0.88, snippet: "Atomic LYCIUM_HL_STARTcontentLYCIUM_HL_END is searchable." }]);
    if (table === "library_publications") return Response.json([publication]);
    if (table === "library_editions") return Response.json([edition]);
    if (table === "library_content_nodes") return Response.json(url.searchParams.get("select")?.includes(",blocks") ? [node] : [{ ...node, blocks: undefined }]);
    if (table === "library_passages") return Response.json(url.searchParams.get("id") === "eq.passage-1" ? [passage] : []);
    if (table === "library_assets") return Response.json([selectedAsset]);
    return Response.json([]);
  });
  return { repository: createSupabaseLibraryRepository({ url: "https://project.supabase.co", publishableKey: "sb_publishable_test", fetcher }), calls };
}

describe("Supabase Library repository", () => {
  it("lists published records and loads a lightweight navigation tree with assets", async () => {
    const { repository, calls } = makeRepository();
    const publications = await repository.listPublications();
    expect(publications[0]?.editionIds).toEqual(["edition-1"]);
    expect(calls[0]?.url.searchParams.get("status")).toBe("eq.published");
    const editions = await repository.listEditions("pub-1");
    expect(editions[0]?.content[0]?.blocks).toBeUndefined();
    expect(editions[0]?.originalDocumentPath).toBe("supabase:library-public/pub-1/edition-1/book.pdf");
    expect(editions[0]?.content[0]?.sourcePage).toBe(12);
    expect(editions[0]?.assets).toHaveLength(1);
  });

  it("maps an external original PDF to its source URL without inventing a Storage path", async () => {
    const sourceUrl = "https://example.test/book.pdf";
    const { repository } = makeRepository({
      asset: { ...asset, storage_bucket: null, storage_path: null, external_url: sourceUrl, file_size_bytes: 1234, provenance: { deliveryMode: "federated", provider: "Open Textbook Library" } },
    });
    const editions = await repository.listEditions("pub-1");
    expect(editions[0]?.originalDocumentPath).toBe(sourceUrl);
    expect(editions[0]?.externalSource).toMatchObject({ url: sourceUrl, format: "pdf", fileSizeBytes: 1234, deliveryMode: "federated", provider: "Open Textbook Library" });
  });

  it("batches edition, node, and asset reads across a publication catalog", async () => {
    const { repository, calls } = makeRepository();
    const editions = await repository.listEditionsForPublications(["pub-1", "pub-2"]);
    expect(editions["pub-1"]).toHaveLength(1);
    expect(editions["pub-2"]).toEqual([]);
    expect(calls).toHaveLength(3);
    expect(calls[0]?.url.searchParams.get("publication_id")).toBe("in.(pub-1,pub-2)");
  });

  it("paginates large REST reads and batches long publication filters", async () => {
    const publications = Array.from({ length: 501 }, (_, index) => ({ ...publication, id: `pub-${index.toString().padStart(3, "0")}` }));
    const calls: Array<{ url: URL; init?: RequestInit }> = [];
    const fetcher: typeof fetch = vi.fn(async (input, init) => {
      const url = new URL(String(input));
      calls.push({ url, init });
      const table = url.pathname.split("/").at(-1);
      if (table === "library_publications") {
        const range = new Headers(init?.headers).get("Range") ?? "0-499";
        const [start, end] = range.split("-").map(Number);
        const page = publications.slice(start, end + 1);
        const last = page.length ? start + page.length - 1 : "*";
        return Response.json(page, { headers: { "Content-Range": `${page.length ? start : "*"}-${last}/${publications.length}` } });
      }
      return Response.json([], { headers: { "Content-Range": "*/0" } });
    });
    const repository = createSupabaseLibraryRepository({ url: "https://project.supabase.co", publishableKey: "sb_publishable_test", fetcher });

    const listed = await repository.listPublications();
    const publicationCalls = calls.filter(call => call.url.pathname.endsWith("/library_publications"));
    const editionCalls = calls.filter(call => call.url.pathname.endsWith("/library_editions"));
    expect(listed).toHaveLength(501);
    expect(publicationCalls.map(call => new Headers(call.init?.headers).get("Range"))).toEqual(["0-499", "500-999"]);
    expect(editionCalls).toHaveLength(6);
    expect(editionCalls.every(call => (call.url.searchParams.get("publication_id")?.match(/pub-/g) ?? []).length <= 100)).toBe(true);
  });

  it("stops after a partial PostgREST page when the total count is unknown", async () => {
    const calls: Array<{ url: URL; init?: RequestInit }> = [];
    const fetcher: typeof fetch = vi.fn(async (input, init) => {
      const url = new URL(String(input));
      calls.push({ url, init });
      const table = url.pathname.split("/").at(-1);
      if (table === "library_editions") {
        const range = new Headers(init?.headers).get("Range");
        if (range !== "0-499") return new Response("Invalid range", { status: 416 });
        return Response.json([{ publication_id: "pub-1" }], { headers: { "Content-Range": "0-0/*" } });
      }
      if (table === "search_library") return Response.json([{ publication, edition, node, passage, score: 0.9, snippet: passage.passage_text }]);
      if (table === "library_content_nodes") return Response.json([node], { headers: { "Content-Range": "0-0/*" } });
      if (table === "library_assets") return Response.json([asset], { headers: { "Content-Range": "0-0/*" } });
      return Response.json([]);
    });
    const repository = createSupabaseLibraryRepository({ url: "https://project.supabase.co", publishableKey: "sb_publishable_test", fetcher });

    const hits = await repository.searchPublication("edition-1", "meteorite found central Indiana");

    expect(hits[0]?.passage.sourcePage).toBe(4);
    expect(calls.filter(call => call.url.pathname.endsWith("/library_editions"))).toHaveLength(1);
    expect(calls.some(call => new Headers(call.init?.headers).get("Range") === "1-500")).toBe(false);
  });

  it("uses the indexed RPC, carries source page data, and supports offset pagination", async () => {
    const { repository, calls } = makeRepository();
    const hits = await repository.searchLibrary("atomic content", { offset: 25 }, 10);
    const rpcCall = calls.find(call => call.url.pathname.endsWith("/rpc/search_library"));
    expect(rpcCall?.init?.method).toBe("POST");
    expect(JSON.parse(String(rpcCall?.init?.body))).toMatchObject({ p_query: "atomic content", p_result_limit: 10, p_result_offset: 25 });
    expect(hits[0]?.passage.sourcePage).toBe(4);
    expect(hits[0]?.snippet).toContain("LYCIUM_HL_STARTcontentLYCIUM_HL_END");
    expect(hits[0]?.edition.originalDocumentPath).toContain("book.pdf");
    expect(hits[0]?.edition.content[0]?.id).toBe("node-1");
  });

  it("resolves edition-scoped citations and rejects passage/node mismatches", async () => {
    const { repository } = makeRepository();
    const citation = await repository.resolveCitation("node-1", "passage-1", "edition-1");
    expect(citation).toMatchObject({ publicationId: "pub-1", editionId: "edition-1", nodeId: "node-1", passageId: "passage-1", sourcePage: 4 });
    const mismatched = await repository.resolveCitation("node-1", "not-the-passage", "edition-1");
    expect(mismatched).toBeNull();
  });

  it("rejects missing endpoint credentials instead of silently falling back", () => {
    expect(() => createSupabaseLibraryRepository({ url: "", publishableKey: "" })).toThrow(/requires a valid project URL/);
  });
});
