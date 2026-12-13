import { useEffect, useState } from "react";
import type { LibraryEdition } from "@lycium/contracts";
import type { LibrarySearchHit } from "@lycium/data-access";
import { libraryRepository } from "./libraryRepository";

export function useLibrarySearch(edition: LibraryEdition | null, readerOpen: boolean) {
  const [query, setQuery] = useState("");
  const [searchHits, setSearchHits] = useState<LibrarySearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [searchResultMode, setSearchResultMode] = useState<"all" | "publications" | "passages">("all");

  useEffect(() => {
    if (!query.trim()) { setSearchHits([]); setSearching(false); setSearchHasMore(false); setSearchError(""); return; }
    let live = true;
    setSearching(true);
    setSearchError("");
    const timer = window.setTimeout(() => {
      const limit = readerOpen && edition ? 16 : 32;
      const search = readerOpen && edition ? libraryRepository.searchPublication(edition.id, query, limit) : libraryRepository.searchLibrary(query, {}, limit);
      search.then(hits => { if (live) { setSearchHits(hits); setSearchHasMore(hits.length === limit); } }).catch(error => { if (live) { setSearchHits([]); setSearchHasMore(false); setSearchError(error instanceof Error ? error.message : "Search is temporarily unavailable. Please try again."); } }).finally(() => { if (live) setSearching(false); });
    }, 180);
    return () => { live = false; window.clearTimeout(timer); };
  }, [edition, query, readerOpen, searchAttempt]);

  const loadMoreSearch = async () => {
    if (!searchHasMore || searching || !query.trim()) return;
    const limit = readerOpen ? 16 : 32;
    setSearching(true);
    setSearchError("");
    try {
      const more = readerOpen && edition
        ? await libraryRepository.searchPublication(edition.id, query, limit, searchHits.length)
        : await libraryRepository.searchLibrary(query, { offset: searchHits.length }, limit);
      setSearchHits(current => [...current, ...more]);
      setSearchHasMore(more.length === limit);
    } catch {
      setSearchHasMore(false);
      setSearchError("More search results could not be loaded. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  return { query, setQuery, searchHits, searching, searchError, searchHasMore, setSearchAttempt, searchResultMode, setSearchResultMode, loadMoreSearch };
}
