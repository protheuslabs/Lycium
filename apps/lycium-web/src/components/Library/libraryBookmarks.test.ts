import { beforeEach, describe, expect, it } from "vitest";
import {
  isLocationBookmarked,
  listEditionBookmarks,
  removeEditionBookmark,
  renameEditionBookmark,
  toggleLocationBookmark,
} from "./libraryBookmarks";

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
    clear: () => {
      store.clear();
    },
  };
}

describe("libraryBookmarks", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it("migrates legacy v1 single-section bookmark without losing user state", () => {
    localStorage.setItem("lycium-library-bookmark:v1:book-1:ed-1", "sec-2");
    const bookmarks = listEditionBookmarks("book-1", "ed-1", (id) => (id === "sec-2" ? "Chapter 2" : undefined));
    expect(bookmarks).toHaveLength(1);
    expect(bookmarks[0]).toMatchObject({
      publicationId: "book-1",
      editionId: "ed-1",
      mode: "normalized",
      sectionId: "sec-2",
      title: "Chapter 2",
    });
  });

  it("supports multiple bookmarks for normalized sections and PDF pages, rename, and remove", () => {
    const first = toggleLocationBookmark("book-1", "ed-1", {
      mode: "normalized",
      sectionId: "sec-1",
      sectionTitle: "1.1 Limits",
    });
    expect(first.added).toBe(true);
    expect(first.bookmarks).toHaveLength(1);

    const second = toggleLocationBookmark("book-1", "ed-1", {
      mode: "original",
      sectionId: "sec-1",
      pageNumber: 14,
      sectionTitle: "1.1 Limits",
    });
    expect(second.added).toBe(true);
    expect(second.bookmarks).toHaveLength(2);

    expect(isLocationBookmarked(second.bookmarks, "original", "sec-1", 14)).toBeDefined();
    expect(isLocationBookmarked(second.bookmarks, "original", "sec-1", 15)).toBeUndefined();

    const pdfBookmarkId = second.bookmarks[0]!.id;
    const renamed = renameEditionBookmark("book-1", "ed-1", pdfBookmarkId, "Exam Review Page");
    expect(renamed.find((bm) => bm.id === pdfBookmarkId)?.title).toBe("Exam Review Page");

    const afterRemove = removeEditionBookmark("book-1", "ed-1", pdfBookmarkId);
    expect(afterRemove).toHaveLength(1);
    expect(afterRemove[0]?.sectionId).toBe("sec-1");
  });
});
