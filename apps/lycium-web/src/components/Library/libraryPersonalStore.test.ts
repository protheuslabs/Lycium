import { beforeEach, describe, expect, it } from "vitest";
import { createLibraryCollection, deleteLibraryCollection, loadFavoritePublicationIds, loadLibraryCollections, removeFromReadingHistory, renameLibraryCollection, setLibraryCollectionMembership, toggleFavoritePublication } from "./libraryPersonalStore";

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

describe("libraryPersonalStore", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it("toggles favorite publication IDs", () => {
    expect(loadFavoritePublicationIds()).toEqual([]);
    expect(toggleFavoritePublication("book-1")).toEqual(["book-1"]);
    expect(toggleFavoritePublication("book-2")).toEqual(["book-2", "book-1"]);
    expect(toggleFavoritePublication("book-1")).toEqual(["book-2"]);
  });

  it("removes reading history keys for a publication edition", () => {
    localStorage.setItem("lycium-library-position:v1:book-1:ed-1", "{}");
    localStorage.setItem("lycium-library-position-book-1", "sec-1");
    removeFromReadingHistory("book-1", "ed-1");
    expect(localStorage.getItem("lycium-library-position:v1:book-1:ed-1")).toBeNull();
    expect(localStorage.getItem("lycium-library-position-book-1")).toBeNull();
  });

  it("creates, renames, and deletes browser-local collections", () => {
    const collection = createLibraryCollection("Biochemistry");
    expect(collection?.name).toBe("Biochemistry");
    expect(createLibraryCollection(" biochemistry ")).toBeNull();
    expect(renameLibraryCollection(collection!.id, "Cell Biology")[0]?.name).toBe("Cell Biology");
    expect(deleteLibraryCollection(collection!.id)).toEqual([]);
    expect(loadLibraryCollections()).toEqual([]);
  });

  it("adds a publication to multiple collections and removes it independently", () => {
    const first = createLibraryCollection("Biology")!;
    const second = createLibraryCollection("Chemistry")!;
    setLibraryCollectionMembership(first.id, "book-1", true);
    setLibraryCollectionMembership(first.id, "book-1", true);
    setLibraryCollectionMembership(second.id, "book-1", true);
    expect(loadLibraryCollections().find(item => item.id === first.id)?.publicationIds).toEqual(["book-1"]);
    expect(loadLibraryCollections().find(item => item.id === second.id)?.publicationIds).toEqual(["book-1"]);
    setLibraryCollectionMembership(first.id, "book-1", false);
    expect(loadLibraryCollections().find(item => item.id === first.id)?.publicationIds).toEqual([]);
    expect(loadLibraryCollections().find(item => item.id === second.id)?.publicationIds).toEqual(["book-1"]);
  });
});
