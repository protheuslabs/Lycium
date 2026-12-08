export type CitationStyle = "APA" | "MLA" | "Chicago";
export type CitationSourceType = "book" | "article-journal" | "webpage";
export type CitationInput = { id?: string; type: CitationSourceType; authors: string; title: string; year: string; publisher?: string; url?: string; doi?: string; isbn?: string; containerTitle?: string; volume?: string; issue?: string; pages?: string };
export function validateCitationInput(input: Pick<CitationInput, "authors" | "title" | "year">) {
  if (!input.authors.split(";").some(name => name.trim()) || !input.title.trim() || !input.year.trim()) throw new Error("Enter at least one author, a title, and a year.");
  if (!/^\d{4}[a-z]?$/i.test(input.year.trim())) throw new Error("Enter a four-digit publication year (an optional suffix such as 2024a is allowed).");
}

export function normalizeSymbolSearch(query: string) { return query.trim().toLocaleLowerCase(); }
export function pickRandomEntry(input: string, random: () => number = Math.random) {
  const entries = input.split(/[\n,;]+/).map(value => value.trim()).filter(Boolean);
  if (!entries.length) throw new Error("Enter at least one item to choose from.");
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error("Random source must return a value from 0 (inclusive) to 1 (exclusive).");
  return { entries, selected: entries[Math.floor(value * entries.length)]! };
}

export function pomodoroSeconds(minutes: number) {
  if (!Number.isFinite(minutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) throw new Error("Set a whole-minute interval from 1 to 180.");
  return minutes * 60;
}
