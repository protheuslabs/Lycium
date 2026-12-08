import type { CitationSourceType } from "./AcademicAdvancedUtilityModel";

export type ReferenceLookupResult = { sourceType: CitationSourceType; authors: string; title: string; year: string; publisher: string; url: string; doi: string; isbn: string; containerTitle: string; volume: string; issue: string; pages: string };
export type ReferenceLookupFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
const empty = (sourceType: CitationSourceType): ReferenceLookupResult => ({ sourceType, authors: "", title: "", year: "", publisher: "", url: "", doi: "", isbn: "", containerTitle: "", volume: "", issue: "", pages: "" });

export function normalizeDoiInput(value: string) {
  return value.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "").trim();
}

export function normalizeIsbnInput(value: string) {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

function requireResponse(response: Response) {
  if (!response.ok) throw new Error(response.status === 404 ? "No metadata record was found. Check the identifier or enter the source manually." : `The metadata service returned HTTP ${response.status}. You can still enter the source manually.`);
  return response.json() as Promise<Record<string, unknown>>;
}

export async function lookupReferenceMetadata(identifierInput: string, fetcher: ReferenceLookupFetch = fetch, signal?: AbortSignal): Promise<ReferenceLookupResult> {
  const doi = normalizeDoiInput(identifierInput);
  if (/^10\.\d{4,9}\//.test(doi)) {
    const response = await fetcher(`https://api.crossref.org/works/${doi.split("/").map(encodeURIComponent).join("/")}`, { signal, headers: { Accept: "application/json" } });
    const payload = await requireResponse(response);
    const message = payload.message as Record<string, unknown> | undefined;
    if (!message || typeof message !== "object") throw new Error("Crossref returned an incomplete record. You can enter the source manually.");
    const authors = Array.isArray(message.author) ? message.author.map((person: unknown) => { const name = person as Record<string, unknown>; const family = typeof name.family === "string" ? name.family : ""; const given = typeof name.given === "string" ? name.given : ""; return family && given ? `${family}, ${given}` : family || given; }).filter(Boolean).join("; ") : "";
    const date = (message["published-print"] ?? message["published-online"] ?? message.created) as { "date-parts"?: unknown[][] } | undefined;
    const yearValue = date?.["date-parts"]?.[0]?.[0];
    const year = typeof yearValue === "number" || typeof yearValue === "string" ? String(yearValue) : "";
    const title = Array.isArray(message.title) ? String(message.title[0] ?? "") : "";
    const container = Array.isArray(message["container-title"]) ? String((message["container-title"] as unknown[])[0] ?? "") : "";
    return { ...empty("article-journal"), authors, title, year, publisher: typeof message.publisher === "string" ? message.publisher : "", url: typeof message.URL === "string" ? message.URL : `https://doi.org/${doi}`, doi, containerTitle: container, volume: typeof message.volume === "string" ? message.volume : "", issue: typeof message.issue === "string" ? message.issue : "", pages: typeof message.page === "string" ? message.page : "" };
  }

  const isbn = normalizeIsbnInput(identifierInput);
  if (/^(?:\d{9}[\dX]|\d{13})$/.test(isbn)) {
    const params = new URLSearchParams({ bibkeys: `ISBN:${isbn}`, jscmd: "data", format: "json" });
    const payload = await requireResponse(await fetcher(`https://openlibrary.org/api/books?${params}`, { signal, headers: { Accept: "application/json" } }));
    const book = payload[`ISBN:${isbn}`] as Record<string, unknown> | undefined;
    if (!book || typeof book !== "object") throw new Error("Open Library has no record for that ISBN. Check the number or enter the source manually.");
    const authors = Array.isArray(book.authors) ? book.authors.map((author: unknown) => { const name = (author as Record<string, unknown>).name; return typeof name === "string" ? name : ""; }).filter(Boolean).join("; ") : "";
    const publishers = Array.isArray(book.publishers) ? book.publishers.map((publisher: unknown) => (publisher as Record<string, unknown>).name).filter((name): name is string => typeof name === "string") : [];
    const date = typeof book.publish_date === "string" ? book.publish_date.match(/\d{4}/)?.[0] ?? "" : "";
    return { ...empty("book"), authors, title: typeof book.title === "string" ? book.title : "", year: date, publisher: publishers.join("; "), url: typeof book.url === "string" ? book.url : `https://openlibrary.org/isbn/${isbn}`, isbn };
  }
  throw new Error("Enter a DOI (10.xxxx/…) or a 10- or 13-digit ISBN. Nothing was sent to a lookup service.");
}
