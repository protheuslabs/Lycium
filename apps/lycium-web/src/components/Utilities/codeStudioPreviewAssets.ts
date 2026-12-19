import type { SandboxProject } from "./codePlaygroundHelpers";

export function createStudioAssetResolver(project: SandboxProject) {
  const assets = new Map(project.files.filter(file => file.content.startsWith("data:")).map(file => [file.name.replace(/^\/+/, ""), file.content]));
  const resolveAssets = (content: string, source: string) => {
    const resolve = (reference: string) => {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return reference;
      try {
        const url = new URL(reference, "https://project.invalid/" + source.replace(/^\/+/, ""));
        if (url.origin !== "https://project.invalid") return reference;
        const path = decodeURIComponent(url.pathname.slice(1));
        const asset = (reference.startsWith("/") ? assets.get("public/" + path) : undefined) ?? assets.get(path);
        return asset ? asset + url.hash : reference;
      } catch { return reference; }
    };
    return content.replace(/(\bsrcset\s*=\s*)(["'])([^"']*)\2/gi, (original, prefix: string, quote: string, candidates: string) => {
      // Data URLs contain commas; leave an authored data-URL srcset intact.
      if (/\bdata:/i.test(candidates)) return original;
      return prefix + quote + candidates.split(",").map(candidate => candidate.replace(/^(\s*)(\S+)/, (_, space: string, url: string) => space + resolve(url))).join(",") + quote;
    }).replace(/(\b(?:src|href|poster)\s*=\s*)(["'])([^"']*)\2/gi, (_, prefix: string, quote: string, reference: string) => prefix + quote + resolve(reference) + quote)
      .replace(/(url\(\s*)(["']?)([^)'"\s]+)\2(\s*\))/gi, (_, prefix: string, quote: string, reference: string, suffix: string) => prefix + quote + resolve(reference) + quote + suffix);
  };
  return resolveAssets;
}

export function studioPreviewCss(project: SandboxProject) {
  const resolveAssets = createStudioAssetResolver(project);
  return project.files.filter(file => file.lang === "css" && !file.content.startsWith("data:")).map(file => resolveAssets(file.content, file.name)).join("\n");
}
