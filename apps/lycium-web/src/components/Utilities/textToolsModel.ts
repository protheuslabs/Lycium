export type TextTransform = "upper" | "lower" | "title" | "sentence" | "sort" | "sort-desc" | "deduplicate" | "trim" | "remove-empty" | "reverse-lines" | "number-lines" | "shuffle-lines";

function splitLines(text: string) {
  const lines = text.split(/\r\n?|\n/);
  const terminated = /[\r\n]$/.test(text);
  if (terminated) lines.pop();
  return { lines, terminated };
}

function joinLines(lines: string[], terminated: boolean) {
  return lines.join("\n") + (terminated ? "\n" : "");
}

function titleCase(text: string) {
  return text.toLocaleLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_, boundary: string, letter: string) => boundary + letter.toLocaleUpperCase());
}

function sentenceCase(text: string) {
  const lowered = text.toLocaleLowerCase();
  return lowered.replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, match => match.toLocaleUpperCase());
}

function shuffleLines(lines: string[]) {
  const next = [...lines];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = secureIndex(index + 1);
    [next[index], next[swap]] = [next[swap]!, next[index]!];
  }
  return next;
}

function secureIndex(max: number) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buffer);
    if (buffer[0]! < limit) return buffer[0]! % max;
  }
}

export function transformText(text: string, operation: TextTransform, ignoreCase = false): string {
  if (operation === "upper") return text.toLocaleUpperCase();
  if (operation === "lower") return text.toLocaleLowerCase();
  if (operation === "title") return titleCase(text);
  if (operation === "sentence") return sentenceCase(text);
  const lines = text.split(/\r\n?|\n/);
  if (operation === "reverse-lines" || operation === "sort" || operation === "sort-desc" || operation === "shuffle-lines" || operation === "number-lines") {
    const split = splitLines(text);
    if (operation === "reverse-lines") split.lines.reverse();
    else if (operation === "shuffle-lines") split.lines = shuffleLines(split.lines);
    else if (operation === "number-lines") split.lines = split.lines.map((line, index) => `${index + 1}. ${line}`);
    else {
      const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: ignoreCase ? "accent" : "variant" });
      split.lines.sort(collator.compare);
      if (operation === "sort-desc") split.lines.reverse();
    }
    return joinLines(split.lines, split.terminated);
  }
  if (operation === "deduplicate") {
    const seen = new Set<string>();
    return lines.filter(line => {
      const normalized = line.trim();
      const key = ignoreCase ? normalized.toLocaleLowerCase() : normalized;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    }).join("\n");
  }
  if (operation === "trim") return lines.map(line => line.trim()).join("\n");
  return lines.filter(line => line.trim().length > 0).join("\n");
}
