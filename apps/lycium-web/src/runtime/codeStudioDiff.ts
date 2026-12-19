export type StudioDiffLine = { kind: "same" | "added" | "removed"; text: string };

/** Bounded line comparison; large files fall back to a whole-file replacement. */
export function compareStudioText(before: string, after: string): StudioDiffLine[] {
  const a = before ? before.split("\n") : [];
  const b = after ? after.split("\n") : [];
  if (before === after) return a.map(text => ({ kind: "same", text }));
  if (a.length * b.length > 250_000) return [
    ...a.map(text => ({ kind: "removed" as const, text })),
    ...b.map(text => ({ kind: "added" as const, text })),
  ];
  const rows = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    rows[i]![j] = a[i] === b[j] ? 1 + rows[i + 1]![j + 1]! : Math.max(rows[i + 1]![j]!, rows[i]![j + 1]!);
  }
  const result: StudioDiffLine[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { result.push({ kind: "same", text: a[i++]! }); j++; }
    else if (i < a.length && (j === b.length || rows[i + 1]![j]! >= rows[i]![j + 1]!)) result.push({ kind: "removed", text: a[i++]! });
    else result.push({ kind: "added", text: b[j++]! });
  }
  return result;
}
