import type { LibraryRepository, LibrarySearchHit } from "@lycium/data-access";

// Fetch enough ranked results from each selected publication to produce a
// globally ranked page. Bound concurrency for remote repositories.
export async function searchLibraryScope(
  repository: LibraryRepository, query: string, ids: string[] | null, offset: number, limit: number,
): Promise<LibrarySearchHit[]> {
  if (ids === null) return repository.searchLibrary(query, { offset }, limit);
  const unique = [...new Set(ids)];
  if (unique.length > 8) {
    // For broad filters, scan the ranked global index instead of issuing one
    // remote request per book. Offset counts only matching hits.
    const allowed = new Set(unique);
    const matched: LibrarySearchHit[] = [];
    let scanned = 0;
    while (matched.length < offset + limit) {
      const page = await repository.searchLibrary(query, { offset: scanned }, 100);
      matched.push(...page.filter(hit => allowed.has(hit.publication.id)));
      scanned += page.length;
      if (page.length < 100) break;
    }
    return matched.slice(offset, offset + limit);
  }
  const results: LibrarySearchHit[][] = [];
  let next = 0;
  async function worker() {
    while (next < unique.length) {
      const id = unique[next++]!;
      const hits: LibrarySearchHit[] = [];
      const needed = offset + limit;
      while (hits.length < needed) {
        const size = Math.min(100, needed - hits.length);
        const page = await repository.searchLibrary(query, { publicationId: id, offset: hits.length }, size);
        hits.push(...page);
        if (page.length < size) break;
      }
      results.push(hits);
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, unique.length) }, worker));
  return results.flat().sort((a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id))
    .slice(offset, offset + limit);
}
