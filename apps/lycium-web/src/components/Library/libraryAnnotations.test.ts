import { beforeEach, describe, expect, it } from "vitest";
import {
  addEditionAnnotation,
  listEditionAnnotations,
  removeEditionAnnotation,
  updateEditionAnnotationNote,
} from "./libraryAnnotations";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe("libraryAnnotations", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it("adds, updates, and removes annotations", () => {
    const added = addEditionAnnotation("book-1", "ed-1", {
      sectionId: "sec-1",
      pageNumber: 5,
      quote: "Energy is conserved.",
      note: "Key law",
      color: "yellow",
    });
    expect(added).toHaveLength(1);
    const id = added[0]!.id;

    const updated = updateEditionAnnotationNote("book-1", "ed-1", id, "First law of thermodynamics");
    expect(updated[0]?.note).toBe("First law of thermodynamics");

    const removed = removeEditionAnnotation("book-1", "ed-1", id);
    expect(removed).toHaveLength(0);
    expect(listEditionAnnotations("book-1", "ed-1")).toHaveLength(0);
  });
});
