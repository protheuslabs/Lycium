export type TextDiffRow = { kind: "unchanged" | "added" | "removed"; text: string; oldLine?: number; newLine?: number };
const maxCells = 1_000_000;
const maxInput = 250_000;
const maxLines = 2_000;
const lines = (text: string) => text === "" ? [] : text.replace(/\r\n?/g, "\n").split("\n");

export function compareTextLines(original: string, modified: string): TextDiffRow[] {
  if (original.length > maxInput || modified.length > maxInput) throw new Error("Compare up to 250,000 characters on each side.");
  const allA = lines(original), allB = lines(modified);
  let prefix = 0, suffix = 0;
  while (prefix < allA.length && prefix < allB.length && allA[prefix] === allB[prefix]) prefix++;
  while (suffix < allA.length - prefix && suffix < allB.length - prefix && allA[allA.length - suffix - 1] === allB[allB.length - suffix - 1]) suffix++;
  const a = allA.slice(prefix, allA.length - suffix), b = allB.slice(prefix, allB.length - suffix), stride = b.length + 1;
  if (allA.length > maxLines || allB.length > maxLines || (a.length + 1) * stride > maxCells) {
    throw new Error("This comparison is too large to align in the browser. Compare a smaller section of each text.");
  }
  const scores = new Uint16Array((a.length + 1) * stride);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      scores[i * stride + j] = a[i] === b[j] ? 1 + scores[(i + 1) * stride + j + 1]! :
        Math.max(scores[(i + 1) * stride + j]!, scores[i * stride + j + 1]!);
    }
  }
  const rows: TextDiffRow[] = allA.slice(0, prefix).map((text, index) => ({ kind: "unchanged", text, oldLine: index + 1, newLine: index + 1 }));
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      rows.push({ kind: "unchanged", text: a[i]!, oldLine: prefix + ++i, newLine: prefix + ++j });
    } else if (i < a.length && (j === b.length || scores[(i + 1) * stride + j]! >= scores[i * stride + j + 1]!)) {
      rows.push({ kind: "removed", text: a[i]!, oldLine: prefix + ++i });
    } else {
      rows.push({ kind: "added", text: b[j]!, newLine: prefix + ++j });
    }
  }
  for (let k = 0; k < suffix; k++) rows.push({ kind: "unchanged", text: allA[allA.length - suffix + k]!, oldLine: allA.length - suffix + k + 1, newLine: allB.length - suffix + k + 1 });
  return rows;
}

export function formatDiffReport(rows: readonly TextDiffRow[]): string {
  return rows.map(row => {
    const marker = row.kind === "added" ? "+" : row.kind === "removed" ? "−" : " ";
    const line = row.kind === "removed" ? row.oldLine : row.newLine ?? row.oldLine;
    return `${marker} ${String(line ?? "").padStart(4)} │ ${row.text}`;
  }).join("\n");
}
