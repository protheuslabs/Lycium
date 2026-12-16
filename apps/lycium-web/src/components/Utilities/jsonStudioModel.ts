export interface JsonEntry { pointer: string; key: string; kind: string; preview: string; depth: number; }

export function escapeJsonPointerToken(token: string): string {
  return token.replace(/~/g, "~0").replace(/\//g, "~1");
}

function* walkJson(value: unknown): Generator<JsonEntry> {
  const pending = [{ item: value, pointer: "", key: "root", depth: 0 }];
  while (pending.length) {
    const { item, pointer, key, depth } = pending.pop()!;
    const kind = item === null ? "null" : Array.isArray(item) ? "array" : typeof item;
    const preview = item !== null && typeof item === "object" ? `${Array.isArray(item) ? "Array" : "Object"} (${Object.keys(item).length})` : JSON.stringify(item);
    yield { pointer, key, kind, preview: preview ?? "undefined", depth };
    if (item && typeof item === "object") {
      const children = Object.entries(item);
      for (let index = children.length - 1; index >= 0; index--) {
        const [childKey, child] = children[index];
        pending.push({ item: child, pointer: `${pointer}/${escapeJsonPointerToken(childKey)}`, key: childKey, depth: depth + 1 });
      }
    }
  }
}

export function flattenJson(value: unknown, limit = 300): JsonEntry[] {
  const entries: JsonEntry[] = [];
  if (limit <= 0) return entries;
  for (const entry of walkJson(value)) {
    entries.push(entry);
    if (entries.length >= limit) break;
  }
  return entries;
}

export function findJsonEntries(value: unknown, query: string, limit = 300): JsonEntry[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return flattenJson(value, limit);
  const matches: JsonEntry[] = [];
  if (limit <= 0) return matches;
  for (const entry of walkJson(value)) {
    if (`${entry.key} ${entry.pointer} ${entry.kind} ${entry.preview}`.toLocaleLowerCase().includes(needle)) matches.push(entry);
    if (matches.length >= limit) break;
  }
  return matches;
}
