export type MarkdownAlignment = "left" | "center" | "right";

export function escapeMarkdownCell(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

export function renderMarkdownTable(headers: string[], rows: string[][], alignment: MarkdownAlignment[]) {
  const marker = (index: number) => alignment[index] === "center" ? ":---:" : alignment[index] === "right" ? "---:" : ":---";
  return [
    `| ${headers.map(escapeMarkdownCell).join(" | ")} |`,
    `| ${headers.map((_, index) => marker(index)).join(" | ")} |`,
    ...rows.map(row => `| ${headers.map((_, index) => escapeMarkdownCell(row[index] ?? "")).join(" | ")} |`),
  ].join("\n");
}

function splitDelimitedLine(line: string, delimiter: string) {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]!;
    if (char === "\"") {
      if (quoted && line[index + 1] === "\"") { current += "\""; index += 1; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      cells.push(current);
      current = "";
    } else current += char;
  }
  cells.push(current);
  return cells;
}

export function parseDelimitedTable(text: string) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n?|\n/).filter(line => line.trim().length > 0);
  if (!lines.length) throw new Error("Paste at least a header row.");
  const delimiter = lines[0]!.includes("\t") ? "\t" : ",";
  const records = lines.map(line => splitDelimitedLine(line, delimiter));
  const width = Math.max(...records.map(record => record.length));
  if (width < 1) throw new Error("Paste at least one column.");
  const padded = records.map(record => Array.from({ length: width }, (_, index) => record[index] ?? ""));
  return { headers: padded[0]!, rows: padded.slice(1) };
}
