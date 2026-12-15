export type SearchablePdfDocument = {
  getPage: (pageNumber: number) => Promise<{
    getTextContent: () => Promise<{ items: unknown[] }>;
  }>;
};

type SearchOptions = {
  firstPage: number;
  lastPage: number;
  isCancelled?: () => boolean;
  onProgress?: (completed: number, total: number) => void;
};

const PAGE_CACHE_LIMIT = 48;
const pageTextCache = new WeakMap<object, Map<number, string>>();

function normalizeSearchText(value: string): string {
  return value.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

function textFromItems(items: unknown[]): string {
  return items.map((item) => {
    if (!item || typeof item !== "object" || !("str" in item)) return "";
    const value = (item as { str?: unknown }).str;
    return typeof value === "string" ? value : "";
  }).join(" ");
}

/** Search the currently opened PDF locally; extracted page text is never persisted. */
export async function searchPdfDocument(
  document: SearchablePdfDocument,
  query: string,
  options: SearchOptions,
): Promise<number[] | null> {
  const needle = normalizeSearchText(query);
  if (!needle) return [];

  let cache = pageTextCache.get(document as object);
  if (!cache) {
    cache = new Map();
    pageTextCache.set(document as object, cache);
  }

  const total = Math.max(0, options.lastPage - options.firstPage + 1);
  const matches: number[] = [];
  for (let pageNumber = options.firstPage; pageNumber <= options.lastPage; pageNumber += 1) {
    if (options.isCancelled?.()) return null;
    let pageText = cache.get(pageNumber);
    if (pageText === undefined) {
      const page = await document.getPage(pageNumber);
      pageText = normalizeSearchText(textFromItems((await page.getTextContent()).items));
      cache.set(pageNumber, pageText);
      while (cache.size > PAGE_CACHE_LIMIT) {
        const oldestPage = cache.keys().next().value;
        if (oldestPage === undefined) break;
        cache.delete(oldestPage);
      }
    } else {
      cache.delete(pageNumber);
      cache.set(pageNumber, pageText);
    }
    if (pageText.includes(needle)) matches.push(pageNumber);
    const completed = pageNumber - options.firstPage + 1;
    options.onProgress?.(completed, total);
  }
  return matches;
}
