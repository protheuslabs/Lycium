/** Reinsert a deleted record without losing any changes made since deletion. */
export function restoreBusinessRecord<T extends { id: string }>(items: readonly T[], removed: { item: T; index: number }): T[] {
  if (items.some(item => item.id === removed.item.id)) return [...items];
  const index = Math.max(0, Math.min(items.length, removed.index));
  return [...items.slice(0, index), removed.item, ...items.slice(index)];
}

export function proposalScopeValid(title: string, client: string, items: readonly { label: string }[]): boolean {
  return Boolean(title.trim() && client.trim() && items.length && items.every(item => item.label.trim()));
}
