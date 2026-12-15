export interface JsonEntry { pointer: string; key: string; kind: string; preview: string; depth: number; }

export function escapeJsonPointerToken(token: string): string {
  return token.replace(/~/g, "~0").replace(/\//g, "~1");
}

export function flattenJson(value: unknown, limit = 300): JsonEntry[] {
  const entries: JsonEntry[] = [];
  const visit = (item: unknown, pointer: string, key: string, depth: number) => {
    if (entries.length >= limit) return;
    const kind = item === null ? "null" : Array.isArray(item) ? "array" : typeof item;
    const preview = item !== null && typeof item === "object" ? `${Array.isArray(item) ? "Array" : "Object"} (${Object.keys(item).length})` : JSON.stringify(item);
    entries.push({ pointer: pointer || "/", key, kind, preview: preview ?? "undefined", depth });
    if (item && typeof item === "object") {
      for (const [childKey, child] of Object.entries(item)) visit(child, `${pointer}/${escapeJsonPointerToken(childKey)}`, childKey, depth + 1);
    }
  };
  visit(value, "", "root", 0);
  return entries;
}

export function findJsonEntries(value: unknown, query: string, limit = 300): JsonEntry[] {
  const needle = query.trim().toLocaleLowerCase();
  const entries = flattenJson(value, limit);
  return needle ? entries.filter(entry => `${entry.key} ${entry.pointer} ${entry.kind} ${entry.preview}`.toLocaleLowerCase().includes(needle)) : entries;
}
