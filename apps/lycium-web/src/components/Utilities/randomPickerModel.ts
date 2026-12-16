export function shuffleEntries<T>(entries: readonly T[], random: () => number = Math.random): T[] {
  const result = [...entries];
  for (let index = result.length - 1; index > 0; index--) {
    const sample = random();
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) throw new Error("Random sample must be between 0 and 1.");
    const other = Math.floor(sample * (index + 1));
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  return result;
}

export function groupEntries<T>(entries: readonly T[], size: number, balanced: boolean): T[][] {
  if (!Number.isInteger(size) || size < 2 || size > 12) throw new Error("Group size must be a whole number from 2 to 12.");
  if (!entries.length) return [];
  const count = Math.ceil(entries.length / size);
  const groups: T[][] = [];
  let offset = 0;
  for (let index = 0; index < count; index++) {
    const length = balanced ? Math.floor(entries.length / count) + (index < entries.length % count ? 1 : 0) : size;
    groups.push(entries.slice(offset, offset + length));
    offset += length;
  }
  return groups;
}
