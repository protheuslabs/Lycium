import { validateCitationInput } from "./AcademicAdvancedUtilityModel";
import type { CitationInput, CitationSourceType, CitationStyle } from "./AcademicAdvancedUtilityModel";

export type SavedReference = { id: string; authors: string; title: string; year: string; publisher: string; url: string; tags: string; notes: string; createdAt: number; sourceType: CitationSourceType; doi: string; isbn: string; containerTitle: string; volume: string; issue: string; pages: string; collectionIds: string[] };
export type ReferenceCollection = { id: string; name: string; createdAt: number };
export type ReferenceManagerData = { references: SavedReference[]; style: CitationStyle; collections: ReferenceCollection[] };
export const DEFAULT_REFERENCE_MANAGER: ReferenceManagerData = { references: [], style: "APA", collections: [] };
const styles: CitationStyle[] = ["APA", "MLA", "Chicago"];

export function normalizeReferences(value: unknown): ReferenceManagerData {
  if (!value || typeof value !== "object") return DEFAULT_REFERENCE_MANAGER;
  const raw = value as Partial<ReferenceManagerData>;
  const references: SavedReference[] = Array.isArray(raw.references) ? raw.references.filter((item): item is SavedReference => Boolean(item && typeof item === "object" && typeof item.id === "string" && typeof item.authors === "string" && typeof item.title === "string" && typeof item.year === "string" && typeof item.publisher === "string" && typeof item.url === "string" && typeof item.tags === "string" && typeof item.notes === "string" && Number.isFinite(item.createdAt))).map(item => {
    const sourceType: CitationSourceType = item.sourceType === "article-journal" || item.sourceType === "webpage" ? item.sourceType : "book";
    return { ...item, sourceType, doi: typeof item.doi === "string" ? item.doi : "", isbn: typeof item.isbn === "string" ? item.isbn : "", containerTitle: typeof item.containerTitle === "string" ? item.containerTitle : "", volume: typeof item.volume === "string" ? item.volume : "", issue: typeof item.issue === "string" ? item.issue : "", pages: typeof item.pages === "string" ? item.pages : "", collectionIds: Array.isArray(item.collectionIds) ? item.collectionIds.filter((id): id is string => typeof id === "string") : [] };
  }) : [];
  const collections = Array.isArray(raw.collections) ? raw.collections.filter((item): item is ReferenceCollection => Boolean(item && typeof item.id === "string" && typeof item.name === "string" && item.name.trim() && Number.isFinite(item.createdAt))).map(item => ({ ...item, name: item.name.trim() })) : [];
  const validCollectionIds = new Set(collections.map(item => item.id));
  for (const reference of references) reference.collectionIds = [...new Set(reference.collectionIds.filter(id => validCollectionIds.has(id)))];
  return { references, style: styles.includes(raw.style as CitationStyle) ? raw.style as CitationStyle : "APA", collections };
}

export function saveReference(data: ReferenceManagerData, reference: SavedReference): ReferenceManagerData {
  if (!reference.title.trim() || !reference.authors.trim()) return data;
  validateCitationInput(reference);
  return { ...data, references: [reference, ...data.references.filter(item => item.id !== reference.id)] };
}

export function removeReference(data: ReferenceManagerData, id: string): ReferenceManagerData {
  const references = data.references.filter(reference => reference.id !== id);
  return references.length === data.references.length ? data : { ...data, references };
}

export function searchReferences(data: ReferenceManagerData, query: string): SavedReference[] {
  const value = query.trim().toLocaleLowerCase();
  return data.references.filter(reference => !value || `${reference.title} ${reference.authors} ${reference.year} ${reference.publisher} ${reference.tags} ${reference.notes} ${reference.doi} ${reference.isbn} ${reference.url} ${reference.containerTitle}`.toLocaleLowerCase().includes(value));
}

export function citationInputForReference(reference: SavedReference): CitationInput {
  return { id: reference.id, type: reference.sourceType, authors: reference.authors, title: reference.title, year: reference.year, publisher: reference.publisher, url: reference.url, doi: reference.doi, isbn: reference.isbn, containerTitle: reference.containerTitle, volume: reference.volume, issue: reference.issue, pages: reference.pages };
}

export function createReferenceCollection(data: ReferenceManagerData, collection: ReferenceCollection): ReferenceManagerData {
  const name = collection.name.trim();
  if (!name) throw new Error("Enter a name for this collection.");
  if (data.collections.some(item => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error("A collection with that name already exists.");
  return { ...data, collections: [...data.collections, { ...collection, name }] };
}

export function assignReferencesToCollection(data: ReferenceManagerData, referenceIds: string[], collectionId: string | null): ReferenceManagerData {
  if (collectionId && !data.collections.some(collection => collection.id === collectionId)) throw new Error("Choose an existing collection.");
  const selected = new Set(referenceIds);
  return { ...data, references: data.references.map(reference => {
    if (!selected.has(reference.id)) return reference;
    const collectionIds = collectionId ? [...new Set([...reference.collectionIds, collectionId])] : [];
    return { ...reference, collectionIds };
  }) };
}
