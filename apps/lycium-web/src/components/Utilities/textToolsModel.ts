export type TextTransform = "upper" | "lower" | "sort" | "deduplicate" | "trim" | "remove-empty" | "reverse-lines";

export function transformText(text: string, operation: TextTransform, ignoreCase = false): string {
  if (operation === "upper") return text.toLocaleUpperCase();
  if (operation === "lower") return text.toLocaleLowerCase();
  const lines = text.split(/\r\n?|\n/);
  if (operation === "reverse-lines" || operation === "sort") {
    const terminated = /[\r\n]$/.test(text);
    if (terminated) lines.pop();
    if (operation === "reverse-lines") lines.reverse();
    else {
      const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: ignoreCase ? "accent" : "variant" });
      lines.sort(collator.compare);
    }
    return lines.join("\n") + (terminated ? "\n" : "");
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
