export type TextTransform = "upper" | "lower" | "sort" | "deduplicate" | "trim" | "remove-empty" | "reverse-lines";

export function transformText(text: string, operation: TextTransform, ignoreCase = false): string {
  if (operation === "upper") return text.toLocaleUpperCase();
  if (operation === "lower") return text.toLocaleLowerCase();
  const lines = text.split(/\r\n?|\n/);
  if (operation === "reverse-lines") return lines.reverse().join("\n");
  if (operation === "sort") {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: ignoreCase ? "base" : "variant" });
    return [...lines].sort(collator.compare).join("\n");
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
