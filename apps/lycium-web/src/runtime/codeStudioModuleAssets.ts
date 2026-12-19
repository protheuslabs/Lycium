/** Rewrite static Vite-style asset URLs without evaluating project code. */
export function resolveStudioModuleAssets(
  source: string, filename: string, files: { name: string; content: string }[]
): string {
  return source.replace(/\bnew\s+URL\(\s*(["'])([^"'\n]+)\1\s*,\s*import\.meta\.url\s*\)/g, (original, _quote: string, reference: string) => {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return original;
    const url = new URL(reference, "https://project.invalid/" + filename);
    if (url.origin !== "https://project.invalid") return original;
    const path = decodeURIComponent(url.pathname.slice(1));
    const file = (reference.startsWith("/") ? files.find(item => item.name === "public/" + path) : undefined)
      ?? files.find(item => item.name === path);
    if (!file) throw new Error("Missing module asset '" + reference + "' imported by '" + filename + "'.");
    if (!file.content.startsWith("data:")) throw new Error("Module URL asset must be imported as a binary asset: " + path);
    return "new URL(" + JSON.stringify(file.content + url.hash) + ")";
  });
}
