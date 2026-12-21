import type Book from "epubjs/types/book";

export type EpubSearchHit = { cfi: string; excerpt: string; chapter: number };

export async function searchEpub(book: Book, query: string, signal: AbortSignal): Promise<EpubSearchHit[]> {
  const hits: EpubSearchHit[] = [];
  const term = query.trim();
  if (!term) return hits;
  const sections: ReturnType<Book["section"]>[] = [];
  book.spine.each((section: ReturnType<Book["section"]>) => sections.push(section));
  for (const section of sections) {
    if (signal.aborted || hits.length >= 100) break;
    const alreadyLoaded = Boolean(section.contents);
    try {
      await section.load(book.load.bind(book));
      if (signal.aborted) break;
      const doc = section.document;
      const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node && hits.length < 100; node = walker.nextNode()) {
        if (node.parentElement?.closest("head, script, style")) continue;
        const value = node.textContent ?? "";
        const lower = value.toLocaleLowerCase();
        const needle = term.toLocaleLowerCase();
        for (let offset = lower.indexOf(needle); offset >= 0 && hits.length < 100; offset = lower.indexOf(needle, offset + needle.length)) {
          const range = doc.createRange();
          range.setStart(node, offset);
          range.setEnd(node, offset + needle.length);
          hits.push({ cfi: section.cfiFromRange(range), excerpt: value.slice(Math.max(0, offset - 60), offset + needle.length + 90), chapter: section.index + 1 });
        }
      }
    } finally {
      if (!alreadyLoaded) section.unload();
    }
  }
  return hits;
}
