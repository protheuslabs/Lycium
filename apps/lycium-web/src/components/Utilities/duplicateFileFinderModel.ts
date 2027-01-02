export type FileEntry = { name: string; relativePath: string; size: number; hash: string };
export type SkippedFile = { relativePath: string; size: number; reason: string };
export const MAX_MATCHING_FILE_BYTES = 256 * 1024 * 1024;

export function sizeCountsForFiles(files: readonly { size: number }[]) {
  const counts = new Map<number, number>();
  for (const file of files) counts.set(file.size, (counts.get(file.size) ?? 0) + 1);
  return counts;
}

export function scanClassification(size: number, counts: ReadonlyMap<number, number>) {
  if ((counts.get(size) ?? 0) < 2) return "unique-size";
  return size > MAX_MATCHING_FILE_BYTES ? "oversized" : "hash";
}

export function redundantGroupBytes(group: readonly FileEntry[]) {
  return Math.max(0, group.length - 1) * (group[0]?.size ?? 0);
}

export function prioritizeDuplicateGroups(groups: Iterable<FileEntry[]>) {
  return [...groups].filter(group => group.length > 1).sort((a, b) => redundantGroupBytes(b) - redundantGroupBytes(a) || a[0]!.hash.localeCompare(b[0]!.hash));
}
