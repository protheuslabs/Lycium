import { describe, expect, it } from "vitest";
import { readSavedLibraryPosition, readingProgressPercent } from "./libraryReadingProgress";

describe("Library reading progress", () => {
  it("estimates normalized reading from the saved section", () => {
    expect(readingProgressPercent({ sectionId: "chapter-2" }, ["chapter-1", "chapter-2", "chapter-3", "chapter-4"])).toBe(50);
    expect(readingProgressPercent({ sectionId: "missing" }, ["chapter-1"])).toBe(0);
  });

  it("uses the saved PDF page when the original document is open", () => {
    expect(readingProgressPercent({ sectionId: "chapter-1", pageNumber: 20, readingMode: "original" }, ["chapter-1", "chapter-2"], 80)).toBe(25);
    expect(readingProgressPercent({ sectionId: "chapter-1", pageNumber: 120, readingMode: "original" }, ["chapter-1"], 80)).toBe(100);
  });

  it("reads supported local position formats and ignores malformed data", () => {
    expect(readSavedLibraryPosition(JSON.stringify({ sectionId: "chapter-1", pageNumber: 12, readingMode: "original", updatedAt: "2026-12-07T12:00:00Z" }))).toMatchObject({ sectionId: "chapter-1", pageNumber: 12, readingMode: "original" });
    expect(readSavedLibraryPosition("chapter-1")).toBeNull();
    expect(readSavedLibraryPosition("{")).toBeNull();
  });
});
