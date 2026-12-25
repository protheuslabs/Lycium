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

export function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJsonKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value as Record<string, unknown>).sort((left, right) => left.localeCompare(right)).map(key => [key, sortJsonKeys((value as Record<string, unknown>)[key])]));
  }
  return value;
}

function jsonErrorIndex(source: string) {
  let index = 0;
  const skip = () => { while (index < source.length && /\s/.test(source[index]!)) index += 1; };
  const parseString = () => {
    if (source[index] !== "\"") return false;
    index += 1;
    while (index < source.length) {
      const char = source[index]!;
      if (char === "\"") { index += 1; return true; }
      if (char === "\\") index += 1;
      index += 1;
    }
    return false;
  };
  const parseValue = (): boolean => {
    skip();
    const char = source[index];
    if (char === "\"") return parseString();
    if (char === "{") {
      index += 1; skip();
      if (source[index] === "}") { index += 1; return true; }
      while (index < source.length) {
        skip();
        if (!parseString()) return false;
        skip();
        if (source[index] !== ":") return false;
        index += 1;
        if (!parseValue()) return false;
        skip();
        if (source[index] === "}") { index += 1; return true; }
        if (source[index] !== ",") return false;
        index += 1;
      }
      return false;
    }
    if (char === "[") {
      index += 1; skip();
      if (source[index] === "]") { index += 1; return true; }
      while (index < source.length) {
        if (!parseValue()) return false;
        skip();
        if (source[index] === "]") { index += 1; return true; }
        if (source[index] !== ",") return false;
        index += 1;
      }
      return false;
    }
    const literal = /^(true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(source.slice(index));
    if (!literal) return false;
    index += literal[0].length;
    return true;
  };
  if (parseValue()) { skip(); if (index >= source.length) return source.length; }
  return Math.min(index, source.length);
}

export function describeJsonParseError(source: string, error: unknown) {
  const message = error instanceof Error ? error.message : "Invalid JSON";
  const position = /position\s+(\d+)/i.exec(message);
  const index = position ? Math.min(source.length, Number(position[1])) : jsonErrorIndex(source);
  const before = source.slice(0, index);
  const line = before.split(/\n/).length;
  const column = before.length - before.lastIndexOf("\n");
  return `${message} (line ${line}, column ${column})`;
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
