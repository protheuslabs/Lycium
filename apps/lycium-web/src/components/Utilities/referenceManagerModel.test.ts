import { describe, expect, it } from "vitest";
import { assignReferencesToCollection, citationInputForReference, createReferenceCollection, DEFAULT_REFERENCE_MANAGER, normalizeReferences, removeReference, saveReference, searchReferences, type SavedReference } from "./referenceManagerModel";

const reference: SavedReference = { id: "ref-1", authors: "Ada Lovelace", title: "Notes on the Engine", year: "1843", publisher: "Scientific Memoirs", url: "https://example.org", tags: "computing, history", notes: "Primary source", createdAt: 10, sourceType: "book", doi: "", isbn: "", containerTitle: "", volume: "", issue: "", pages: "", collectionIds: [] };

describe("local reference manager model", () => {
  it("saves and updates records and maps the saved fields into citation input", () => {
    const saved = saveReference(DEFAULT_REFERENCE_MANAGER, reference);
    expect(citationInputForReference(saved.references[0]!)).toMatchObject({ id: "ref-1", type: "book", authors: "Ada Lovelace", title: "Notes on the Engine", isbn: "" });
    expect(saveReference(saved, { ...reference, notes: "Updated note" }).references).toHaveLength(1);
    expect(saveReference(saved, { ...reference, title: "", id: "invalid" })).toBe(saved);
    expect(() => saveReference(saved, { ...reference, year: "24", id: "invalid" })).toThrow("four-digit");
  });

  it("searches metadata, tags, and notes, then removes only the selected reference", () => {
    const saved = saveReference(DEFAULT_REFERENCE_MANAGER, reference);
    expect(searchReferences(saved, "primary source")).toHaveLength(1);
    expect(searchReferences(saved, "biology")).toHaveLength(0);
    expect(removeReference(saved, "ref-1").references).toEqual([]);
    expect(removeReference(saved, "missing")).toBe(saved);
  });

  it("normalizes invalid persisted state and unsupported citation styles", () => {
    expect(normalizeReferences({ style: "Other", references: [{ ...reference, sourceType: undefined, collectionIds: undefined }, { id: "broken" }] })).toEqual({ references: [{ ...reference, sourceType: "book", doi: "", isbn: "", containerTitle: "", volume: "", issue: "", pages: "", collectionIds: [] }], style: "APA", collections: [] });
  });

  it("adds named collections and bulk-assigns selected references without duplicating membership", () => {
    const saved = saveReference(DEFAULT_REFERENCE_MANAGER, reference);
    const withCollection = createReferenceCollection(saved, { id: "project-1", name: "Biology project", createdAt: 11 });
    expect(assignReferencesToCollection(withCollection, ["ref-1"], "project-1").references[0]?.collectionIds).toEqual(["project-1"]);
    expect(() => createReferenceCollection(withCollection, { id: "duplicate", name: "biology PROJECT", createdAt: 12 })).toThrow("already exists");
    expect(assignReferencesToCollection(withCollection, ["ref-1"], null).references[0]?.collectionIds).toEqual([]);
  });
});

it("finds saved sources using publisher identifiers, URLs and container titles", () => {
  const saved = saveReference(DEFAULT_REFERENCE_MANAGER, { ...reference, doi:"10.1234/example", isbn:"9780140328721", containerTitle:"Review of Computing" });
  for (const q of ["10.1234/EXAMPLE", "9780140328721", "example.org", "Review of Computing"]) expect(searchReferences(saved,q)).toHaveLength(1);
});
