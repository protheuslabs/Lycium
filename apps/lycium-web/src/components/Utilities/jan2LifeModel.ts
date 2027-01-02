import { restoreBusinessRecord } from "./dec30BusinessModel";

export type RemovedRecord<T> = { item: T; index: number };

/** Record the positions at each clear operation, before filtering gathered items. */
export function gatheredBatch<T extends { id: string; done: boolean }>(items: readonly T[]): RemovedRecord<T>[] {
  return items.flatMap((item, index) => item.done ? [{ item, index }] : []);
}

/** Replay clears in reverse chronology, preserving later edits to remaining items. */
export function restoreGatheredBatches<T extends { id: string }>(items: readonly T[], batches: readonly (readonly RemovedRecord<T>[])[]): T[] {
  return [...batches].reverse().reduce<T[]>((current, batch) =>
    batch.reduce((restored, removed) => restoreBusinessRecord(restored, removed), current), [...items]);
}
