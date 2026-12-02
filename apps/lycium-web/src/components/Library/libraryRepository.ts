import type { LibraryCitation, LibraryContentNode, LibraryEdition, LyciumSourceRecord } from "@lycium/contracts";
import type { LibraryRepository, LibrarySearchFilters, LibrarySearchHit } from "@lycium/data-access";
import { generalChemistryEdition, generalChemistryPublication } from "./libraryCatalog";

const publications = [generalChemistryPublication];
const editions: LibraryEdition[] = [generalChemistryEdition];
const flatten = (nodes: LibraryContentNode[]): LibraryContentNode[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);

export const libraryRepository: LibraryRepository = {
  async listPublications(filters = {}) {
    return publications.filter(item => !filters.subject || item.subjects.some(subject => subject.toLowerCase() === filters.subject!.toLowerCase()));
  },
  async getPublication(publicationId) { return publications.find(item => item.id === publicationId) ?? null; },
  async listEditions(publicationId) { return editions.filter(item => item.publicationId === publicationId); },
  async getTableOfContents(editionId) { return editions.find(item => item.id === editionId)?.content ?? []; },
  async getSection(sectionId) { return editions.flatMap(item => flatten(item.content)).find(node => node.id === sectionId) ?? null; },
  async getPassage(passageId) { return editions.flatMap(item => item.passages ?? []).find(passage => passage.id === passageId) ?? null; },
  async searchLibrary(query, filters: LibrarySearchFilters = {}, limit = 20) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const hits: LibrarySearchHit[] = [];
    for (const publication of publications) {
      if (filters.publicationId && filters.publicationId !== publication.id) continue;
      if (filters.subject && !publication.subjects.some(subject => subject.toLowerCase() === filters.subject!.toLowerCase())) continue;
      for (const edition of editions.filter(item => item.publicationId === publication.id && (!filters.editionId || item.id === filters.editionId))) {
        for (const node of flatten(edition.content)) {
          const haystack = `${node.title} ${publication.title} ${publication.subjects.join(" ")} ${(publication.tags ?? []).join(" ")}`.toLowerCase();
          const matchedTerms = terms.filter(term => haystack.includes(term));
          if (!matchedTerms.length) continue;
          const score = matchedTerms.length / terms.length + (node.title.toLowerCase().includes(query.toLowerCase()) ? 1 : 0);
          hits.push({ publication, edition, node, score, matchedTerms });
        }
      }
    }
    return hits.sort((a, b) => b.score - a.score || a.node.title.localeCompare(b.node.title)).slice(0, Math.max(1, limit));
  },
  async searchPublication(editionId, query, limit = 20) {
    const edition = editions.find(item => item.id === editionId);
    return edition ? libraryRepository.searchLibrary(query, { publicationId: edition.publicationId, editionId }, limit) : [];
  },
  async getRelatedAssets(contentNodeId) {
    return editions.flatMap(item => item.assets).filter(asset => asset.contentNodeId === contentNodeId);
  },
  async resolveCitation(nodeId, passageId): Promise<LibraryCitation | null> {
    const edition = editions.find(item => flatten(item.content).some(node => node.id === nodeId));
    const publication = edition && publications.find(item => item.id === edition.publicationId);
    const node = edition && flatten(edition.content).find(item => item.id === nodeId);
    const passage = passageId && edition ? edition.passages?.find(item => item.id === passageId && item.contentNodeId === nodeId) : undefined;
    if (!edition || !publication || !node || (passageId && !passage)) return null;
    return { publicationId: publication.id, editionId: edition.id, nodeId, ...(passageId ? { passageId } : {}), sourceUrl: passage?.sourceUrl ?? node.sourceUrl ?? publication.sourceUrl, attribution: passage?.attribution ?? publication.license.attribution, license: passage?.license ?? publication.license };
  },
};

export function toLyciumSourceRecord(citation: LibraryCitation, publication = publications.find(item => item.id === citation.publicationId)): LyciumSourceRecord {
  if (!publication) throw new Error(`Unknown Library publication: ${citation.publicationId}`);
  return { id: `library:${citation.publicationId}:${citation.editionId}:${citation.passageId ?? citation.nodeId}`, type: "textbook", title: `${publication.title} — ${citation.nodeId}`, url: citation.sourceUrl, license: citation.license.identifier, attribution: citation.attribution, publicationId: citation.publicationId, editionId: citation.editionId, nodeId: citation.nodeId, ...(citation.passageId ? { passageId: citation.passageId } : {}) };
}
