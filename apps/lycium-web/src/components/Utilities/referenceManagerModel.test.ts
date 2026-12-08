import { describe, expect, it } from "vitest";
import { citationForReference, DEFAULT_REFERENCE_MANAGER, normalizeReferences, removeReference, saveReference, searchReferences, type SavedReference } from "./referenceManagerModel";

const reference: SavedReference = { id: "ref-1", authors: "Ada Lovelace", title: "Notes on the Engine", year: "1843", publisher: "Scientific Memoirs", url: "https://example.org", tags: "computing, history", notes: "Primary source", createdAt: 10 };

describe("local reference manager model", () => {
  it("saves and updates references while reusing existing citation formatting", () => {
    const saved = saveReference(DEFAULT_REFERENCE_MANAGER, reference);
    expect(citationForReference(saved.references[0]!, "APA")).toContain("Lovelace, A. (1843)");
    expect(citationForReference(saved.references[0]!, "MLA")).toContain("Notes on the Engine");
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
    expect(normalizeReferences({ style: "Other", references: [reference, { id: "broken" }] })).toEqual({ references: [reference], style: "APA" });
  });
});
