import { parseCsv } from "./csvJsonModel";

export type TableAlignment = "left" | "center" | "right";
export type MarkdownTable = { headers: string[]; rows: string[][]; alignment: TableAlignment[] };

export function importMarkdownTable(text: string, delimiter: "," | "\t"): MarkdownTable {
  if (new TextEncoder().encode(text).length > 1024 * 1024) throw new Error("Paste at most 1 MiB of table data.");
  const [headers, ...rows] = parseCsv(text, delimiter);
  if (!headers || !headers.some(cell => cell.trim())) throw new Error("Include a header row.");
  if (headers.length > 30 || rows.length > 200) throw new Error("Use at most 30 columns and 200 data rows.");
  if (rows.some(row => row.length !== headers.length)) throw new Error("Each row must contain the same number of columns as the header.");
  return { headers, rows, alignment: headers.map(() => "left") };
}

export function renderMarkdownTable({ headers, rows, alignment }: MarkdownTable): string {
  const escapeCell = (value: string) => value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r\n?|\n/g, "<br>");
  return [
    `| ${headers.map(escapeCell).join(" | ")} |`,
    `| ${headers.map((_, i) => alignment[i] === "center" ? ":---:" : alignment[i] === "right" ? "---:" : ":---").join(" | ")} |`,
    ...rows.map(row => `| ${headers.map((_, i) => escapeCell(row[i] ?? "")).join(" | ")} |`),
  ].join("\n");
}
