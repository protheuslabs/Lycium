import { describe, expect, it, vi } from "vitest";
import type { LibraryRepository, LibrarySearchHit } from "@lycium/data-access";
import { searchLibraryScope } from "./libraryScopedSearch";

describe("scoped library search", () => {
  it("searches selected publications before ranking and paging", async () => {
    const hit = (id: string, score: number) => ({ passage: { id }, score }) as LibrarySearchHit;
    const data: Record<string, LibrarySearchHit[]> = {
      a: [hit("a1", 9), hit("a2", 3)],
      b: [hit("b1", 8), hit("b2", 4)],
    };
    const searchLibrary = vi.fn(async (_query: string, filters = {}, limit = 20) => {
      const { publicationId, offset = 0 } = filters as { publicationId: string; offset?: number };
      return (data[publicationId] ?? []).slice(offset, offset + limit);
    });
    const repository = { searchLibrary } as unknown as LibraryRepository;
    expect((await searchLibraryScope(repository, "query", ["a", "b", "a"], 1, 2)).map(h => h.passage.id))
      .toEqual(["b1", "b2"]);
    expect(searchLibrary).toHaveBeenCalledTimes(2);
    expect(await searchLibraryScope(repository, "query", [], 0, 2)).toEqual([]);
  });
});
