export type TextDiffRow = { kind: "unchanged" | "added" | "removed"; text: string; oldLine?: number; newLine?: number };
const maxCells = 1_000_000;
const maxInput = 250_000;
const maxLines = 2_000;
const lines = (text: string) => text === "" ? [] : text.replace(/\r\n?/g, "\n").split("\n");

export function compareTextLines(original: string, modified: string, options: { ignoreWhitespace?: boolean } = {}): TextDiffRow[] {
  if (original.length > maxInput || modified.length > maxInput) throw new Error("Compare up to 250,000 characters on each side.");
  const a = lines(original), b = lines(modified);
  const aKeys = options.ignoreWhitespace ? a.map(line => line.replace(/\s+/g, "")) : a;
  const bKeys = options.ignoreWhitespace ? b.map(line => line.replace(/\s+/g, "")) : b;
  const stride = b.length + 1;
  if (a.length > maxLines || b.length > maxLines || (a.length + 1) * stride > maxCells) {
    throw new Error("This comparison is too large to align in the browser. Compare a smaller section of each text.");
  }
  const scores = new Uint16Array((a.length + 1) * stride);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      scores[i * stride + j] = aKeys[i] === bKeys[j] ? 1 + scores[(i + 1) * stride + j + 1]! :
        Math.max(scores[(i + 1) * stride + j]!, scores[i * stride + j + 1]!);
    }
  }
  const rows: TextDiffRow[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && aKeys[i] === bKeys[j]) {
      rows.push({ kind: "unchanged", text: a[i]!, oldLine: ++i, newLine: ++j });
    } else if (i < a.length && (j === b.length || scores[(i + 1) * stride + j]! >= scores[i * stride + j + 1]!)) {
      rows.push({ kind: "removed", text: a[i]!, oldLine: ++i });
    } else {
      rows.push({ kind: "added", text: b[j]!, newLine: ++j });
    }
  }
  return rows;
}

export function formatDiffReport(rows: readonly TextDiffRow[]): string {
  return rows.map(row => {
    const marker = row.kind === "added" ? "+" : row.kind === "removed" ? "−" : " ";
    const line = row.kind === "removed" ? row.oldLine : row.newLine ?? row.oldLine;
    return `${marker} ${String(line ?? "").padStart(4)} │ ${row.text}`;
  }).join("\n");
}
