export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseJournalEntries(serialized: string | null): Record<string, string> {
  if (!serialized) return {};
  const value: unknown = JSON.parse(serialized);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Stored journal data is invalid.");
  return Object.fromEntries(Object.entries(value).filter(([date, text]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && typeof text === "string"));
}

/** Restore the JSON format that this journal exports. Reject an invalid backup atomically. */
export function parseJournalBackup(serialized: string): Record<string, string> {
  const value: unknown = JSON.parse(serialized);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Choose a Lycium journal JSON backup.");
  const rows = Object.entries(value);
  if (rows.some(([day, text]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || typeof text !== "string") return true;
    const parsed = new Date(`${day}T12:00:00.000Z`);
    return !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day;
  })) throw new Error("Backup includes an invalid date or non-text entry. No entries were imported.");
  return Object.fromEntries(rows);
}

export function mergeJournalBackup(current: Record<string, string>, backup: Record<string, string>) {
  const additions = Object.entries(backup).filter(([day]) => !Object.prototype.hasOwnProperty.call(current, day));
  return { entries: { ...current, ...Object.fromEntries(additions) }, added: additions.length, skipped: Object.keys(backup).length - additions.length };
}

/** Search recorded dates and text together with whitespace-delimited terms. */
export function findJournalDates(entries: Record<string, string>, query: string): string[] {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return Object.keys(entries).filter(day => entries[day]?.trim() &&
    terms.every(term => (day + " " + entries[day]).toLocaleLowerCase().includes(term))
  ).sort().reverse();
}
