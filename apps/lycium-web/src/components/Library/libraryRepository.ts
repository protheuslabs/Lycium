import type { LibraryCitation, LibraryContentNode, LibraryEdition, LibraryPassage, LibraryPublication, LyciumSourceRecord } from "@lycium/contracts";
import type { LibraryRepository, LibrarySearchFilters, LibrarySearchHit } from "@lycium/data-access";
import { createSupabaseLibraryRepository } from "./supabaseLibraryRepository";

type Manifest = { contractVersion: string; publications: LibraryPublication[]; editions: LibraryEdition[] };
type SearchIndex = { editionId: string; passages: LibraryPassage[] };
type SectionShard = { contentNodeId: string; editionId: string; blocks: NonNullable<LibraryContentNode["blocks"]> };
type Fetcher = typeof fetch;

const basePath = (process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium").replace(/\/$/, "");
const dataRoot = `${basePath}/library-data`;
export const libraryAssetUrl = (assetPath: string) => {
  if (/^https:\/\//i.test(assetPath)) return assetPath;
  if (assetPath.startsWith("supabase:")) {
    const [bucket, ...parts] = assetPath.slice("supabase:".length).split("/");
    const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    if (!projectUrl || !bucket || !parts.length) throw new Error("Supabase asset URL configuration is incomplete.");
    return `${projectUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${parts.map(encodeURIComponent).join("/")}`;
  }
  return `${dataRoot}/${assetPath.replace(/^\//, "")}`;
};
const flatten = (nodes: LibraryContentNode[]): LibraryContentNode[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
const asJson = async <T,>(response: Response, resource: string): Promise<T> => {
  if (!response.ok) throw new Error(`Library data could not be loaded (${response.status}): ${resource}`);
  return response.json() as Promise<T>;
};

export function createStaticLibraryRepository(fetcher: Fetcher = fetch, manifestFile = "manifest.json"): LibraryRepository {
  let manifestPromise: Promise<Manifest> | null = null;
  const searchPromises = new Map<string, Promise<SearchIndex>>();
  const sectionPromises = new Map<string, Promise<SectionShard>>();
  const editionPromises = new Map<string, Promise<LibraryEdition>>();
  const getManifest = () => manifestPromise ??= fetcher(`${dataRoot}/${manifestFile}`).then(response => asJson<Manifest>(response, "catalog manifest"));
  const getEdition = async (editionId: string): Promise<LibraryEdition | null> => {
    const manifest = await getManifest();
    const record = manifest.editions.find(item => item.id === editionId);
    if (!record) return null;
    if (record.content) return record;
    if (!record.path) return record;
    let pending = editionPromises.get(editionId);
    if (!pending) {
      pending = fetcher(`${dataRoot}/${record.path.replace(/^\//, "")}`).then(response => asJson<LibraryEdition>(response, `edition ${editionId}`));
      editionPromises.set(editionId, pending);
    }
    return pending;
  };
  const getSearchIndex = async (edition: LibraryEdition): Promise<SearchIndex> => {
    let pending = searchPromises.get(edition.id);
    if (!pending) {
      if (!edition.searchIndexPath) return { editionId: edition.id, passages: edition.passages ?? [] };
      pending = fetcher(`${dataRoot}/${edition.searchIndexPath.replace(/^\//, "")}`).then(response => asJson<SearchIndex>(response, `search index for ${edition.id}`));
      searchPromises.set(edition.id, pending);
    }
    return pending;
  };
  const findNode = async (nodeId: string) => {
    const manifest = await getManifest();
    for (const edition of manifest.editions) {
      const node = flatten(edition.content).find(item => item.id === nodeId);
      if (node) return { manifest, edition, node };
    }
    return null;
  };
  const getPassageEntry = async (passageId: string) => {
    const manifest = await getManifest();
    for (const edition of manifest.editions) {
      const fullEdition = await getEdition(edition.id);
      if (!fullEdition) continue;
      const index = await getSearchIndex(fullEdition);
      const passage = index.passages.find(item => item.id === passageId);
      if (passage) return { manifest, edition: fullEdition, passage };
    }
    return null;
  };

  return {
    async listPublications(filters = {}) {
      const manifest = await getManifest();
      return manifest.publications.filter(item => (item.status === undefined || item.status === "published") && (!filters.subject || item.subjects.some(subject => subject.toLowerCase() === filters.subject!.toLowerCase())));
    },
    async getPublication(publicationId) { return (await getManifest()).publications.find(item => item.id === publicationId) ?? null; },
    async listEditions(publicationId) {
      const manifest = await getManifest();
      const publication = manifest.publications.find(item => item.id === publicationId);
      const availableIds = new Set(manifest.editions.filter(item => item.publicationId === publicationId).map(item => item.id));
      const ids = [...new Set([...(publication?.editionIds ?? []), ...availableIds])].filter(id => availableIds.has(id));
      return (await Promise.all(ids.map(getEdition))).filter((item): item is LibraryEdition => item !== null);
    },
    async listEditionsForPublications(publicationIds) {
      const manifest = await getManifest();
      const requested = new Set(publicationIds);
      const byPublication = new Map<string, string[]>();
      for (const edition of manifest.editions) {
        if (!requested.has(edition.publicationId)) continue;
        const ids = byPublication.get(edition.publicationId) ?? [];
        ids.push(edition.id);
        byPublication.set(edition.publicationId, ids);
      }
      const publications = new Map(manifest.publications.map(item => [item.id, item]));
      const entries = await Promise.all(publicationIds.map(async id => {
        const available = byPublication.get(id) ?? [];
        const allowed = new Set(available);
        const ordered = [...new Set([...(publications.get(id)?.editionIds ?? []), ...available])].filter(key => allowed.has(key));
        const editions = await Promise.all(ordered.map(getEdition));
        return [id, editions.filter((item): item is LibraryEdition => item !== null)] as const;
      }));
      return Object.fromEntries(entries);
    },
    async getTableOfContents(editionId) { return (await getEdition(editionId))?.content ?? []; },
    async getSection(sectionId) {
      const found = await findNode(sectionId);
      if (!found) return null;
      if (!found.node.contentPath) return found.node;
      let pending = sectionPromises.get(sectionId);
      if (!pending) {
        pending = fetcher(`${dataRoot}/${found.node.contentPath.replace(/^\//, "")}`)
          .then(response => asJson<SectionShard>(response, `section ${sectionId}`));
        sectionPromises.set(sectionId, pending);
      }
      const shard = await pending;
      return { ...found.node, blocks: shard.blocks };
    },
    async getPassage(passageId) { return (await getPassageEntry(passageId))?.passage ?? null; },
    async searchLibrary(query, filters: LibrarySearchFilters = {}, limit = 20) {
      const normalized = query.toLowerCase().trim();
      const terms = normalized.split(/\s+/).filter(Boolean);
      if (!terms.length) return [];
      const manifest = await getManifest();
      const results: LibrarySearchHit[] = [];
      for (const edition of manifest.editions) {
        if (filters.editionId && filters.editionId !== edition.id) continue;
        if (filters.publicationId && filters.publicationId !== edition.publicationId) continue;
        const publication = manifest.publications.find(item => item.id === edition.publicationId);
        if (!publication || publication.status === "draft" || publication.status === "restricted" || (filters.subject && !publication.subjects.some(subject => subject.toLowerCase() === filters.subject!.toLowerCase()))) continue;
        if (!filters.editionId && !filters.includeHistorical && publication.editionIds[0] !== edition.id) continue;
        const fullEdition = await getEdition(edition.id);
        if (!fullEdition) continue;
        const index = await getSearchIndex(fullEdition);
        const nodeMap = new Map(flatten(fullEdition.content).map(node => [node.id, node]));
        for (const passage of index.passages) {
          if (passage.status === "withheld") continue;
          const text = passage.text.toLowerCase();
          const matchedTerms = terms.filter(term => text.includes(term));
          if (!matchedTerms.length) continue;
          const score = matchedTerms.length / terms.length + (text.includes(normalized) ? 0.5 : 0);
          const node = nodeMap.get(passage.contentNodeId);
          if (node) results.push({ publication, edition: fullEdition, node, passage, score, matchedTerms });
        }
      }
      const offset = Math.max(0, filters.offset ?? 0);
      return results.sort((a, b) => b.score - a.score || (a.passage.sourcePage ?? 0) - (b.passage.sourcePage ?? 0)).slice(offset, offset + Math.min(100, Math.max(1, limit)));
    },
    async searchPublication(editionId, query, limit = 20, offset = 0) {
      const edition = await getEdition(editionId);
      return edition ? this.searchLibrary(query, { publicationId: edition.publicationId, editionId, offset }, limit) : [];
    },
    async getRelatedAssets(contentNodeId) {
      const found = await findNode(contentNodeId);
      return found?.edition.assets.filter(asset => asset.contentNodeId === contentNodeId) ?? [];
    },
    async resolveCitation(nodeId, passageId, editionId): Promise<LibraryCitation | null> {
      const manifest = await getManifest();
      const candidates = manifest.editions.filter(item => !editionId || item.id === editionId);
      let found: { manifest: Manifest; edition: LibraryEdition; node: LibraryContentNode } | null = null;
      for (const editionRecord of candidates) {
        const edition = await getEdition(editionRecord.id);
        const node = edition && flatten(edition.content).find(item => item.id === nodeId);
        if (edition && node) {
          if (found) return null;
          found = { manifest, edition, node };
        }
      }
      if (!found) return null;
      const passage = passageId ? await getPassageEntry(passageId) : null;
      if (passageId && (!passage || passage.passage.contentNodeId !== nodeId || passage.edition.id !== found.edition.id)) return null;
      const license = passage?.passage.license ?? found.node.license ?? found.manifest.publications.find(item => item.id === found.edition.publicationId)?.license;
      const publication = found.manifest.publications.find(item => item.id === found.edition.publicationId);
      if (!license || !publication) return null;
      return { publicationId: publication.id, editionId: found.edition.id, nodeId, ...(passageId ? { passageId } : {}), sourcePage: passage?.passage.sourcePage ?? found.node.sourcePage, sourceUrl: passage?.passage.sourceUrl ?? found.node.sourceUrl ?? publication.sourceUrl, attribution: passage?.passage.attribution ?? license.attribution, license };
    },
  };
}

const librarySource = process.env.NEXT_PUBLIC_LYCIUM_LIBRARY_SOURCE ?? "static";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const libraryCatalogPreview = process.env.NEXT_PUBLIC_LYCIUM_LIBRARY_PREVIEW === "true";
export const libraryRepository: LibraryRepository = librarySource === "supabase"
  ? createSupabaseLibraryRepository({ url: supabaseUrl, publishableKey: supabasePublishableKey })
  : createStaticLibraryRepository(fetch, libraryCatalogPreview ? "catalog-preview.json" : "manifest.json");

if (librarySource !== "static" && librarySource !== "supabase") throw new Error(`Unsupported Library data source: ${librarySource}`);

export function toLyciumSourceRecord(citation: LibraryCitation, publication?: LibraryPublication): LyciumSourceRecord {
  if (!publication) throw new Error("Pass the resolved Library publication when creating a source record.");
  return { id: `library:${citation.publicationId}:${citation.editionId}:${citation.passageId ?? citation.nodeId}`, type: "textbook", title: `${publication.title} — ${citation.nodeId}`, url: citation.sourceUrl, sourcePage: citation.sourcePage, license: citation.license.identifier, attribution: citation.attribution, publicationId: citation.publicationId, editionId: citation.editionId, nodeId: citation.nodeId, ...(citation.passageId ? { passageId: citation.passageId } : {}) };
}
