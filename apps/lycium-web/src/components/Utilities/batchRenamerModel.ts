export type RenameEntry = { originalName: string; nextName: string };

function safeFilenamePart(value: string): string {
  return Array.from(value, char => {
    const code = char.charCodeAt(0);
    return char === "/" || char === "\\" || code < 32 || code === 127 ? "-" : char;
  }).join("").replace(/^\.+$/, "").slice(0, 120);
}

export function buildRenamePlan(names: readonly string[], prefix: string, find: string, replacement: string, casing: "original" | "lower" | "upper" = "original", start = 1, padding = 1, enumerate = true): RenameEntry[] {
  if (!Number.isInteger(padding) || padding < 1 || padding > 12) throw new Error("Sequence digits must be from 1 to 12.");
  if (enumerate && (!Number.isSafeInteger(start) || start < 0 || !Number.isSafeInteger(start + names.length))) throw new Error("Enter a nonnegative safe starting number.");
  if (names.length > 500) throw new Error("Rename up to 500 files at once.");
  const safePrefix = safeFilenamePart(prefix);
  const safeReplacement = safeFilenamePart(replacement);
  const plan = names.map((originalName, index) => {
    const dot = originalName.lastIndexOf(".");
    const hasExtension = dot > 0;
    const base = hasExtension ? originalName.slice(0, dot) : originalName;
    const extension = hasExtension ? originalName.slice(dot) : "";
    const renamed = find ? base.split(find).join(safeReplacement) : base;
    const adjusted = casing === "lower" ? renamed.toLowerCase() : casing === "upper" ? renamed.toUpperCase() : renamed;
    const stem = `${safePrefix}${safeFilenamePart(adjusted)}${enumerate ? "-" + String(index + start).padStart(padding, "0") : ""}`;
    if (!stem || /^\.+$/.test(stem)) throw new Error("Rename rules must leave a nonempty filename.");
    return { originalName, nextName: `${stem}${safeFilenamePart(extension)}` };
  });
  const namesSet = new Set(plan.map(entry => entry.nextName.toLocaleLowerCase()));
  if (namesSet.size !== plan.length) throw new Error("The rename rules produce duplicate filenames. Change the prefix or replacement.");
  return plan;
}
