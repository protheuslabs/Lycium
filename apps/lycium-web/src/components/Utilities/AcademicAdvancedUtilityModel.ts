export type CitationStyle = "APA" | "MLA" | "Chicago";
export function formatCitation(style: CitationStyle, authorsInput: string, title: string, yearInput: string, publisher: string, url: string) {
  const authors = authorsInput.split(";").map(name => name.trim()).filter(Boolean);
  const cleanTitle = title.trim(), year = yearInput.trim(), source = publisher.trim(), link = url.trim();
  if (!authors.length || !cleanTitle || !year) throw new Error("Enter at least one author, a title, and a year.");
  if (!/^\d{4}[a-z]?$/i.test(year)) throw new Error("Enter a four-digit publication year (an optional suffix such as 2024a is allowed).");
  const parsedAuthors = authors.map(name => {
    const parts = name.split(/\s+/);
    if (parts.length < 2) return { given: "", family: parts[0]! };
    return { given: parts.slice(0, -1).join(" "), family: parts.at(-1)! };
  });
  const apaName = (author: typeof parsedAuthors[number]) => author.given ? `${author.family}, ${author.given.slice(0,1)}.` : author.family;
  const mlaName = (author: typeof parsedAuthors[number]) => author.given ? `${author.given} ${author.family}` : author.family;
  const apaAuthors = parsedAuthors.length === 1 ? apaName(parsedAuthors[0]!)
    : parsedAuthors.length === 2 ? `${apaName(parsedAuthors[0]!)}, & ${apaName(parsedAuthors[1]!)}`
    : `${apaName(parsedAuthors[0]!)}, et al.`;
  const mlaAuthors = parsedAuthors.length === 1 ? `${parsedAuthors[0]!.given ? `${parsedAuthors[0]!.family}, ${parsedAuthors[0]!.given}` : parsedAuthors[0]!.family}`
    : parsedAuthors.length > 2 ? `${parsedAuthors[0]!.given ? `${parsedAuthors[0]!.family}, ${parsedAuthors[0]!.given}` : parsedAuthors[0]!.family}, et al.`
    : `${parsedAuthors[0]!.given ? `${parsedAuthors[0]!.family}, ${parsedAuthors[0]!.given}` : parsedAuthors[0]!.family}, and ${mlaName(parsedAuthors[1]!)}`;
  const titleOutput = style === "MLA" ? `“${cleanTitle}.”` : cleanTitle;
  const publisherOutput = source ? `${style === "APA" ? `${source}.` : `${source},`}` : "";
  if (style === "APA") return `${apaAuthors} (${year}). ${titleOutput}.${source ? ` ${publisherOutput}` : ""}${link ? ` ${link}` : ""}`;
  if (style === "MLA") return `${mlaAuthors}. ${titleOutput}${source ? ` ${publisherOutput}` : ""} ${year}.${link ? ` ${link}.` : ""}`;
  return `${mlaAuthors}. ${titleOutput}${source ? ` ${publisherOutput}` : ""} ${year}.${link ? ` ${link}.` : ""}`;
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
