import { formatCitation } from "./AcademicAdvancedUtilityModel";
import type { CitationStyle } from "./AcademicAdvancedUtilityModel";

export type SavedReference = { id: string; authors: string; title: string; year: string; publisher: string; url: string; tags: string; notes: string; createdAt: number };
export type ReferenceManagerData = { references: SavedReference[]; style: CitationStyle };
export const DEFAULT_REFERENCE_MANAGER: ReferenceManagerData = { references: [], style: "APA" };
const styles: CitationStyle[] = ["APA", "MLA", "Chicago"];

export function normalizeReferences(value: unknown): ReferenceManagerData {
  if (!value || typeof value !== "object") return DEFAULT_REFERENCE_MANAGER;
  const raw = value as Partial<ReferenceManagerData>;
  const references = Array.isArray(raw.references) ? raw.references.filter((item): item is SavedReference => Boolean(item && typeof item === "object" && typeof item.id === "string" && typeof item.authors === "string" && typeof item.title === "string" && typeof item.year === "string" && typeof item.publisher === "string" && typeof item.url === "string" && typeof item.tags === "string" && typeof item.notes === "string" && Number.isFinite(item.createdAt))) : [];
  return { references, style: styles.includes(raw.style as CitationStyle) ? raw.style as CitationStyle : "APA" };
}

export function saveReference(data: ReferenceManagerData, reference: SavedReference): ReferenceManagerData {
  if (!reference.title.trim() || !reference.authors.trim()) return data;
  formatCitation(data.style, reference.authors, reference.title, reference.year, reference.publisher, reference.url);
  return { ...data, references: [reference, ...data.references.filter(item => item.id !== reference.id)] };
}

export function removeReference(data: ReferenceManagerData, id: string): ReferenceManagerData {
  const references = data.references.filter(reference => reference.id !== id);
  return references.length === data.references.length ? data : { ...data, references };
}

export function searchReferences(data: ReferenceManagerData, query: string): SavedReference[] {
  const value = query.trim().toLocaleLowerCase();
  return data.references.filter(reference => !value || `${reference.title} ${reference.authors} ${reference.year} ${reference.publisher} ${reference.tags} ${reference.notes}`.toLocaleLowerCase().includes(value));
}

export function citationForReference(reference: SavedReference, style: CitationStyle): string {
  return formatCitation(style, reference.authors, reference.title, reference.year, reference.publisher, reference.url);
}
