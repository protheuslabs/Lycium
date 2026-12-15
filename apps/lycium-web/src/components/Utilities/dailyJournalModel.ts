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
