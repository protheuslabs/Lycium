export function parseTabSeparatedTable(input: string): string[][] {
  const cells = input.replace(/\r?\n$/, "").split(/\r?\n/).map(row => row.split("\t"));
  const width = cells[0]?.length ?? 0;
  if (!input.trim() || !width || width > 50 || cells.length > 501 || cells.some(row => row.length !== width)) {
    throw new Error("Use a rectangular table with up to 50 columns and 500 data rows.");
  }
  return cells;
}
