import type { ConsoleEntry } from "../components/Utilities/codePlaygroundHelpers";

export interface GroupedCodeStudioConsoleEntry extends ConsoleEntry {
  repeatCount: number;
}

/** Collapse only adjacent identical records so log order stays chronological. */
export function groupCodeStudioConsoleEntries(entries: readonly ConsoleEntry[]): GroupedCodeStudioConsoleEntry[] {
  const grouped: GroupedCodeStudioConsoleEntry[] = [];
  for (const entry of entries) {
    const previous = grouped.at(-1);
    if (previous && previous.level === entry.level && previous.text === entry.text && previous.fileName === entry.fileName && previous.line === entry.line) {
      previous.repeatCount += 1;
    } else {
      grouped.push({ ...entry, repeatCount: 1 });
    }
  }
  return grouped;
}

export function formatCodeStudioConsoleValue(value: unknown): string {
  if (value instanceof Error) return value.stack || value.message;
  if (typeof value === "string") return value;
  const seen = new WeakSet<object>();
  try {
    const serialized = JSON.stringify(value, (_key, item: unknown) => {
      if (typeof item === "bigint") return `${item}n`;
      if (item && typeof item === "object") {
        if (seen.has(item)) return "[Circular]";
        seen.add(item);
      }
      return item;
    }, 2);
    return serialized ?? String(value);
  } catch { return String(value); }
}

export function parseStructuredCodeStudioValue(value: string): unknown | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return parsed !== null && typeof parsed === "object" ? parsed : null;
  } catch { return null; }
}
