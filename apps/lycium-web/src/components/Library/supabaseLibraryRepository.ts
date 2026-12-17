import type { LibraryCitation, LibraryContentNode, LibraryEdition, LibraryLicense, LibraryPassage, LibraryPublication } from "@lycium/contracts";
import type { LibraryRepository, LibrarySearchFilters, LibrarySearchHit } from "@lycium/data-access";
import { loadLibraryCatalogManifest } from "./libraryCatalogManifest";

type Row = Record<string, unknown>;
type Fetcher = typeof fetch;
const REST_PAGE_SIZE = 500;
const FILTER_BATCH_SIZE = 100;
const REQUEST_TIMEOUT_MS = 8_000;

export type SupabaseLibraryConfig = {
  url: string;
  publishableKey: string;
  fetcher?: Fetcher;
};

const publicationColumns = "id,title,subtitle,description,publication_type,authors,editors,publisher,published_at,subjects,tags,language,academic_level,source_url,cover_asset_id,license,isbn,external_identifiers,status";
const editionColumns = "id,publication_id,version,published_at,imported_at,source_url,language,academic_level,import_report,status,is_current,extraction_revision";
const nodeColumns = "id,edition_id,parent_node_id,stable_anchor,title,kind,sort_order,source_page,source_url,content_path,attribution,license,blocks";
const assetColumns = "id,edition_id,content_node_id,asset_kind,storage_bucket,storage_path,external_url,media_type,content_sha256,file_size_bytes,alt,caption,attribution,license,access_level,provenance";
const passageColumns = "id,edition_id,content_node_id,stable_anchor,passage_text,source_page,source_url,attribution,license,status";

const string = (row: Row, key: string, fallback = "") => typeof row[key] === "string" ? row[key] as string : fallback;
const optionalString = (row: Row, key: string) => typeof row[key] === "string" ? row[key] as string : undefined;
const strings = (row: Row, key: string) => Array.isArray(row[key]) ? (row[key] as unknown[]).filter((item): item is string => typeof item === "string") : [];
const jsonObject = <T,>(row: Row, key: string): T => row[key] as T;
const status = (value: unknown): "draft" | "published" | "restricted" => value === "draft" || value === "restricted" ? value : "published";
const publicStoragePath = (row: Row) => {
  const externalUrl = optionalString(row, "external_url");
  if (externalUrl && /^https:\/\//i.test(externalUrl)) return externalUrl;
  return `supabase:${string(row, "storage_bucket")}/${string(row, "storage_path")}`;
};

function mapPublication(row: Row, editionIds: string[] = []): LibraryPublication {
  return {
    id: string(row, "id"), title: string(row, "title"), subtitle: optionalString(row, "subtitle"),
    description: optionalString(row, "description"), publicationType: optionalString(row, "publication_type"),
    authors: strings(row, "authors"), editors: strings(row, "editors"), publisher: string(row, "publisher"),
    publishedAt: optionalString(row, "published_at"), subjects: strings(row, "subjects"), tags: strings(row, "tags"),
    language: string(row, "language", "en"), academicLevel: optionalString(row, "academic_level"), sourceUrl: string(row, "source_url"),
    coverAssetId: optionalString(row, "cover_asset_id"), license: jsonObject<LibraryLicense>(row, "license"), editionIds,
    isbn: optionalString(row, "isbn"), externalIdentifiers: Array.isArray(row.external_identifiers) ? row.external_identifiers as LibraryPublication["externalIdentifiers"] : [],
    status: status(row.status),
  };
}

function mapNode(row: Row): LibraryContentNode {
  return {
    id: string(row, "id"), stableAnchor: string(row, "stable_anchor", string(row, "id")), title: string(row, "title"),
    kind: string(row, "kind", "section") as LibraryContentNode["kind"], sourcePage: typeof row.source_page === "number" ? row.source_page : undefined, sourceUrl: optionalString(row, "source_url"),
    contentPath: optionalString(row, "content_path"), attribution: optionalString(row, "attribution"),
    license: row.license ? jsonObject<LibraryLicense>(row, "license") : undefined,
    blocks: Array.isArray(row.blocks) ? row.blocks as LibraryContentNode["blocks"] : undefined,
  };
}

function nestNodes(rows: Row[]): LibraryContentNode[] {
  const nodes = rows.map(mapNode);
  const byId = new Map(nodes.map(node => [node.id, node]));
  const roots: LibraryContentNode[] = [];
  rows.forEach((row, index) => {
    const node = nodes[index]!;
    const parentId = optionalString(row, "parent_node_id");
    const parent = parentId ? byId.get(parentId) : undefined;
    if (parent) (parent.children ??= []).push(node);
    else roots.push(node);
  });
  return roots;
}

function mapAsset(row: Row): LibraryEdition["assets"][number] {
  return {
    id: string(row, "id"), contentNodeId: optionalString(row, "content_node_id"), path: publicStoragePath(row),
    mediaType: string(row, "media_type"), sha256: string(row, "content_sha256"), alt: optionalString(row, "alt"),
    caption: optionalString(row, "caption"), attribution: string(row, "attribution"), license: jsonObject<LibraryLicense>(row, "license"),
  };
}

function mapEdition(row: Row, nodes: Row[] = [], assets: Row[] = []): LibraryEdition {
  const mappedAssets = assets.map(mapAsset);
  const original = assets.find(asset => asset.asset_kind === "original-document" && asset.access_level === "public");
  const originalLicense = original?.license && typeof original.license === "object" ? original.license as Record<string, unknown> : null;
  const originalProvenance = original?.provenance && typeof original.provenance === "object" ? original.provenance as Record<string, unknown> : null;
  const deliveryMode = typeof originalProvenance?.deliveryMode === "string" ? originalProvenance.deliveryMode : null;
  const report = row.import_report && typeof row.import_report === "object" ? row.import_report as LibraryEdition["importReport"] : { status: "needs-review" as const, nodeCount: nodes.length, passageCount: 0, assetCount: assets.length, warnings: ["Import report is unavailable."] };
  return {
    id: string(row, "id"), publicationId: string(row, "publication_id"), version: string(row, "version"),
    publishedAt: optionalString(row, "published_at"), importedAt: optionalString(row, "imported_at"), sourceUrl: string(row, "source_url"),
    originalDocumentPath: original ? publicStoragePath(original) : undefined,
    ...(original && typeof original.external_url === "string" && /^https:\/\//i.test(original.external_url)
      ? {
          externalSource: {
            url: original.external_url,
            format: "pdf" as const,
            ...(deliveryMode === "pdfjs_range" || deliveryMode === "pdfjs_full" || deliveryMode === "federated" || deliveryMode === "torrent_gateway" ? { deliveryMode } : {}),
            ...(typeof originalProvenance?.provider === "string" ? { provider: originalProvenance.provider } : {}),
            ...(typeof originalLicense?.name === "string" ? { licenseName: originalLicense.name } : {}),
            ...(typeof original.file_size_bytes === "number" ? { fileSizeBytes: original.file_size_bytes } : {}),
            ...(typeof original.content_sha256 === "string" && original.content_sha256 ? { integrityHash: original.content_sha256 } : {}),
            ...(typeof original.license === "string" && original.license ? { licenseName: original.license } : {}),
          },
        }
      : {}),
    language: string(row, "language", "en"),
    academicLevel: optionalString(row, "academic_level"), content: nestNodes(nodes), assets: mappedAssets, importReport: report,
    status: status(row.status),
  };
}

function mapPassage(row: Row): LibraryPassage {
  return {
    id: string(row, "id"), contentNodeId: string(row, "content_node_id"), stableAnchor: string(row, "stable_anchor"),
    text: string(row, "passage_text"), sourcePage: typeof row.source_page === "number" ? row.source_page : undefined,
    sourceUrl: string(row, "source_url"), attribution: string(row, "attribution"), license: jsonObject<LibraryLicense>(row, "license"),
    ...(row.status === "withheld" ? { status: "withheld" as const } : {}),
  };
}

export function createSupabaseLibraryRepository(config: SupabaseLibraryConfig): LibraryRepository {
  const root = config.url.replace(/\/$/, "");
  const fetcher = config.fetcher ?? fetch;
  let localCatalogPromise: ReturnType<typeof loadLibraryCatalogManifest> | undefined;
  const loadLocalCatalog = () => localCatalogPromise ??= loadLibraryCatalogManifest();
  if (!/^https?:\/\//i.test(root) || !config.publishableKey.trim()) throw new Error("Supabase Library mode requires a valid project URL and publishable key.");

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetchWithTimeout(`${root}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: config.publishableKey, Authorization: `Bearer ${config.publishableKey}`, Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
    });
    if (!response.ok) {
      throw new Error(`Supabase Library request failed (${response.status}).`);
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  }

  async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS);
    const signal = init.signal
      ? AbortSignal.any([init.signal, timeoutController.signal])
      : timeoutController.signal;
    try {
      return await fetcher(url, { ...init, signal });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function get(table: string, query: Record<string, string>): Promise<Row[]> {
    const rows: Row[] = [];
    let start = 0;
    while (true) {
      const response = await fetchWithTimeout(`${root}/rest/v1/${table}?${new URLSearchParams(query)}`, {
        headers: {
          apikey: config.publishableKey,
          Authorization: `Bearer ${config.publishableKey}`,
          Accept: "application/json",
          "Range-Unit": "items",
          Range: `${start}-${start + REST_PAGE_SIZE - 1}`,
        },
      });
      if (!response.ok) throw new Error(`Supabase Library request failed (${response.status}).`);
      const page = await response.json() as Row[];
      rows.push(...page);
      if (page.length === 0) break;

      const contentRange = response.headers.get("Content-Range");
      const rangeMatch = contentRange?.match(/^(\d+)-(\d+)\/(\d+|\*)$/);
      if (rangeMatch) {
        const next = Number(rangeMatch[2]) + 1;
        const total = rangeMatch[3] === "*" ? undefined : Number(rangeMatch[3]);
        if (total !== undefined && next >= total) break;
        if (total === undefined && page.length < REST_PAGE_SIZE) break;
        start = next;
      } else {
        if (page.length < REST_PAGE_SIZE) break;
        start += page.length;
      }
    }
    return rows;
  }
  const chunks = <T,>(items: T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
  const getByIds = async (table: string, query: Record<string, string>, key: string, ids: string[]) => {
    if (!ids.length) return [] as Row[];
    const pages = await Promise.all(chunks(ids, FILTER_BATCH_SIZE).map(batch => get(table, { ...query, [key]: `in.(${batch.join(",")})` })));
    return pages.flat();
  };
  const getEditions = (query: Record<string, string>) => get("library_editions", { select: editionColumns, status: "eq.published", order: "is_current.desc,version.desc,id.asc", ...query });
  const getNodes = (editionIds: string[], includeBlocks: boolean) => getByIds("library_content_nodes", {
    select: includeBlocks ? nodeColumns : "id,edition_id,parent_node_id,stable_anchor,title,kind,sort_order,source_page,source_url,content_path,attribution,license",
    order: "edition_id.asc,sort_order.asc,id.asc",
  }, "edition_id", editionIds);
  const getAssets = (editionIds: string[]) => getByIds("library_assets", { select: assetColumns, access_level: "eq.public", order: "edition_id.asc,id.asc" }, "edition_id", editionIds);
  const listEditionRecordsForPublications = async (publicationIds: string[]) => {
    if (!publicationIds.length) return {};
    try {
      const editionPages = await Promise.all(chunks(publicationIds, FILTER_BATCH_SIZE).map(batch => getEditions({ publication_id: `in.(${batch.join(",")})` })));
      const editionRows = editionPages.flat();
      const ids = editionRows.map(row => string(row, "id"));
      const [nodeRows, assetRows] = await Promise.all([getNodes(ids, false), getAssets(ids)]);
      const groupBy = (rows: Row[], key: string) => {
        const groups = new Map<unknown, Row[]>();
        for (const row of rows) {
          const value = row[key];
          const group = groups.get(value) ?? [];
          group.push(row);
          groups.set(value, group);
        }
        return groups;
      };
      const nodesByEdition = groupBy(nodeRows, "edition_id");
      const assetsByEdition = groupBy(assetRows, "edition_id");
      const editionsByPublication = groupBy(editionRows, "publication_id");
      return Object.fromEntries(publicationIds.map(publicationId => [publicationId, (editionsByPublication.get(publicationId) ?? []).map(row => mapEdition(row, nodesByEdition.get(row.id) ?? [], assetsByEdition.get(row.id) ?? []))]));
    } catch {
      const catalog = await loadLocalCatalog();
      return Object.fromEntries(publicationIds.map(publicationId => [publicationId, catalog.editionsByPublication[publicationId] ?? []]));
    }
  };
  const listEditionRecords = async (publicationId: string) => (await listEditionRecordsForPublications([publicationId]))[publicationId] ?? [];

  return {
    async listPublications(filters = {}) {
      try {
        const rows = await get("library_publications", {
          select: publicationColumns, status: "eq.published", order: "title.asc,id.asc",
          ...(filters.subject ? { subjects: `cs.{"${filters.subject.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"}` } : {}),
        });
        const ids = rows.map(row => string(row, "id"));
        const editionPages = await Promise.all(chunks(ids, FILTER_BATCH_SIZE).map(batch => get("library_editions", { select: "id,publication_id,is_current,status", publication_id: `in.(${batch.join(",")})`, status: "eq.published", order: "is_current.desc,id.asc" })));
        const editions = editionPages.flat();
        const editionIdsByPublication = new Map<unknown, string[]>();
        for (const edition of editions) {
          const ids = editionIdsByPublication.get(edition.publication_id) ?? [];
          ids.push(string(edition, "id"));
          editionIdsByPublication.set(edition.publication_id, ids);
        }
        return rows.filter(row => !filters.subject || strings(row, "subjects").some(subject => subject.toLowerCase() === filters.subject!.toLowerCase()))
          .map(row => mapPublication(row, editionIdsByPublication.get(row.id) ?? []));
      } catch {
        const catalog = await loadLocalCatalog();
        return catalog.publications.filter(publication => !filters.subject || publication.subjects.some(subject => subject.toLowerCase() === filters.subject!.toLowerCase()));
      }
    },
    async getPublication(publicationId) {
      try {
        const [rows, editions] = await Promise.all([
          get("library_publications", { select: publicationColumns, id: `eq.${publicationId}`, status: "eq.published", limit: "1" }),
          get("library_editions", { select: "id,publication_id", publication_id: `eq.${publicationId}`, status: "eq.published", order: "is_current.desc,id.asc" }),
        ]);
        return rows[0] ? mapPublication(rows[0], editions.map(row => string(row, "id"))) : null;
      } catch {
        const catalog = await loadLocalCatalog();
        return catalog.publications.find(publication => publication.id === publicationId) ?? null;
      }
    },
    listEditions: listEditionRecords,
    listEditionsForPublications: listEditionRecordsForPublications,
    async getTableOfContents(editionId) {
      const rows = await getNodes([editionId], false);
      return nestNodes(rows);
    },
    async getSection(sectionId) {
      const rows = await get("library_content_nodes", { select: nodeColumns, id: `eq.${sectionId}`, limit: "1" });
      return rows[0] ? mapNode(rows[0]) : null;
    },
    async getPassage(passageId) {
      const rows = await get("library_passages", { select: passageColumns, id: `eq.${passageId}`, status: "eq.published", limit: "1" });
      return rows[0] ? mapPassage(rows[0]) : null;
    },
    async searchLibrary(query, filters: LibrarySearchFilters = {}, limit = 20) {
      const trimmed = query.trim();
      if (!trimmed) return [];
      if (trimmed.length > 200) throw new Error("Search queries must be 200 characters or fewer.");
      const rows = await request<Row[]>("rpc/search_library", {
        method: "POST",
        body: JSON.stringify({ p_query: trimmed, p_publication_id: filters.publicationId ?? null, p_edition_id: filters.editionId ?? null, p_include_historical: filters.includeHistorical ?? false, p_result_limit: Math.min(100, Math.max(1, limit)), p_result_offset: Math.max(0, filters.offset ?? 0) }),
      });
      const editionIds = [...new Set(rows.map(row => string(jsonObject<Row>(row, "edition"), "id")))];
      const [nodeRows, assetRows] = await Promise.all([getNodes(editionIds, false), getAssets(editionIds)]);
      return rows.map(row => {
        const publication = mapPublication(jsonObject<Row>(row, "publication"));
        const editionRow = jsonObject<Row>(row, "edition");
        const edition = mapEdition(editionRow, nodeRows.filter(item => item.edition_id === editionRow.id), assetRows.filter(item => item.edition_id === editionRow.id));
        const node = mapNode(jsonObject<Row>(row, "node"));
        const passage = mapPassage(jsonObject<Row>(row, "passage"));
        const snippet = string(row, "snippet", passage.text);
        return { publication, edition, node, passage, score: typeof row.score === "number" ? row.score : 0, snippet, matchedTerms: trimmed.toLowerCase().split(/\s+/).filter(term => passage.text.toLowerCase().includes(term)) } satisfies LibrarySearchHit;
      });
    },
    async searchPublication(editionId, query, limit = 20, offset = 0) {
      const rows = await get("library_editions", { select: "publication_id", id: `eq.${editionId}`, status: "eq.published", limit: "1" });
      return rows[0] ? this.searchLibrary(query, { publicationId: string(rows[0], "publication_id"), editionId, offset }, limit) : [];
    },
    async getRelatedAssets(contentNodeId) {
      const rows = await get("library_assets", { select: assetColumns, content_node_id: `eq.${contentNodeId}`, access_level: "eq.public" });
      return rows.map(mapAsset);
    },
    async resolveCitation(nodeId, passageId, editionId): Promise<LibraryCitation | null> {
      const nodeRows = await get("library_content_nodes", { select: "id,edition_id,source_page,source_url,attribution,license", id: `eq.${nodeId}`, ...(editionId ? { edition_id: `eq.${editionId}` } : {}), limit: "2" });
      if (nodeRows.length !== 1) return null;
      const node = nodeRows[0]!;
      const editionRows = await get("library_editions", { select: "id,publication_id,source_url,status", id: `eq.${string(node, "edition_id")}`, status: "eq.published", limit: "1" });
      if (!editionRows[0]) return null;
      const edition = editionRows[0]!;
      const publicationRows = await get("library_publications", { select: publicationColumns, id: `eq.${string(edition, "publication_id")}`, status: "eq.published", limit: "1" });
      if (!publicationRows[0]) return null;
      const passageRows = passageId ? await get("library_passages", { select: passageColumns, id: `eq.${passageId}`, edition_id: `eq.${string(edition, "id")}`, content_node_id: `eq.${nodeId}`, status: "eq.published", limit: "1" }) : [];
      if (passageId && !passageRows[0]) return null;
      const publication = mapPublication(publicationRows[0]!);
      const passage = passageRows[0];
      const license = passage ? jsonObject<LibraryLicense>(passage, "license") : node.license ? jsonObject<LibraryLicense>(node, "license") : publication.license;
      return { publicationId: publication.id, editionId: string(edition, "id"), nodeId, ...(passageId ? { passageId } : {}), sourcePage: passage && typeof passage.source_page === "number" ? passage.source_page : typeof node.source_page === "number" ? node.source_page : undefined, sourceUrl: passage ? string(passage, "source_url") : optionalString(node, "source_url") ?? string(edition, "source_url"), attribution: passage ? string(passage, "attribution") : optionalString(node, "attribution") ?? license.attribution, license };
    },
  };
}
