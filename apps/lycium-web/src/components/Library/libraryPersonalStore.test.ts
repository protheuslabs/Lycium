import { beforeEach, describe, expect, it } from "vitest";
import { loadFavoritePublicationIds, removeFromReadingHistory, toggleFavoritePublication } from "./libraryPersonalStore";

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
});
