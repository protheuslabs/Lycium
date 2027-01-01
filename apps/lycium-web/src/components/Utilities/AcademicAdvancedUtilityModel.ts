export type CitationStyle = "APA" | "MLA" | "Chicago";
export type CitationSourceType = "book" | "article-journal" | "webpage";
export type CitationInput = { id?: string; type: CitationSourceType; authors: string; title: string; year: string; publisher?: string; url?: string; doi?: string; isbn?: string; containerTitle?: string; volume?: string; issue?: string; pages?: string };
export function validateCitationInput(input: Pick<CitationInput, "authors" | "title" | "year">) {
  if (!input.authors.split(";").some(name => name.trim()) || !input.title.trim() || !input.year.trim()) throw new Error("Enter at least one author, a title, and a year.");
  if (input.authors.split(";").some(name => /^org:\s*$/i.test(name.trim()))) throw new Error("Enter an organization name after org:.");
  if (!/^\d{4}[a-z]?$/i.test(input.year.trim())) throw new Error("Enter a four-digit publication year (an optional suffix such as 2024a is allowed).");
}

export function normalizeSymbolSearch(query: string) { return query.trim().toLocaleLowerCase(); }
export function matchesSymbolSearch(symbol: string, name: string, query: string) {
  const normalized = normalizeSymbolSearch(query);
  const codePoint = symbol.codePointAt(0)?.toString(16).padStart(4,"0");
  return !normalized || `${symbol} ${name}`.toLocaleLowerCase().includes(normalized) || normalized === `u+${codePoint}` || normalized === `0x${codePoint}`;
}
export function parsePickerEntries(input: string) {
  return input.split(/[\n,;]+/).map(value => value.trim()).filter(Boolean);
}

export function pickRandomEntry(input: string, random: () => number = Math.random) {
  const entries = parsePickerEntries(input);
  if (!entries.length) throw new Error("Enter at least one item to choose from.");
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error("Random source must return a value from 0 (inclusive) to 1 (exclusive).");
  const index = Math.floor(value * entries.length);
  return { entries, index, selected: entries[index]! };
}

export function pickRandomIndexFromPool(remainingIndices: readonly number[], random: () => number = Math.random) {
  if (!remainingIndices.length) throw new Error("All entries have been drawn. Reset the pool to pick again.");
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error("Random source must return a value from 0 (inclusive) to 1 (exclusive).");
  return remainingIndices[Math.floor(value * remainingIndices.length)]!;
}

export function pomodoroSeconds(minutes: number) {
  if (!Number.isFinite(minutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) throw new Error("Set a whole-minute interval from 1 to 180.");
  return minutes * 60;
}
