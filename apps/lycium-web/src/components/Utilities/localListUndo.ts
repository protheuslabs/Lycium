export type RemovedRow<T> = { item: T; index: number; beforeId?: string; afterId?: string };

export function captureRemoval<T extends { id: string }>(items: T[], item: T): RemovedRow<T> {
  const index = items.findIndex(row => row.id === item.id);
  return { item, index, beforeId: items[index - 1]?.id, afterId: items[index + 1]?.id };
}

export function restoreRemoval<T extends { id: string }>(items: T[], removal: RemovedRow<T>): T[] {
  if (items.some(row => row.id === removal.item.id)) return items;
  const after = items.findIndex(row => row.id === removal.afterId);
  const before = items.findIndex(row => row.id === removal.beforeId);
  const index = after >= 0 ? after : before >= 0 ? before + 1 : Math.max(0, Math.min(items.length, removal.index));
  return [...items.slice(0, index), removal.item, ...items.slice(index)];
}

export function restoreRemovals<T extends { id: string }>(items: T[], removals: RemovedRow<T>[]): T[] {
  return [...removals].reverse().reduce(restoreRemoval<T>, items);
}

export function eventPlanFilename(title: string) {
  const stem = title.trim().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-+|-+$/g, "");
  return `${stem || "event-plan"}.md`;
}
