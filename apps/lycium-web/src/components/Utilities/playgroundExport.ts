import type { SandboxProject } from "./codePlaygroundHelpers";
import { escapeAttribute, playgroundConfig, preparePlaygroundProject, resourceTags } from "./playgroundPipeline";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { studioCdnUrl } from "../../runtime/codeStudioCdnUrl";

/** Srcset URLs may contain commas (notably data URLs); descriptors end at commas. */
function rewriteSrcset(input: string, resolve: (url: string) => string) {
  let result = "", pos = 0;
  while (pos < input.length) {
    const separators = input.slice(pos).match(/^[\s,]+/)?.[0] ?? "";
    result += separators; pos += separators.length;
    if (pos >= input.length) break;
    const token = input.slice(pos).match(/^\S+/)?.[0] ?? "";
    if (!token) break;
    const trailing = token.match(/,+$/)?.[0] ?? "";
    const url = token.slice(0, token.length - trailing.length);
    result += resolve(url) + trailing; pos += token.length;
    if (trailing) continue;
    const descriptors = input.slice(pos).match(/^[^,]*/)?.[0] ?? "";
    result += descriptors; pos += descriptors.length;
  }
  return result;
}

/** Inline only literal local media references, not arbitrary matching text. */
export function inlinePortableAssets(source: string, filename: string, files: SandboxProject["files"], kind: "html" | "css") {
  const assets = new Map(files.filter(file => file.content.startsWith("data:")).map(file => [file.name, file.content]));
  const resolve = (reference: string) => {
    if (!reference || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return reference;
    try {
      const url = new URL(reference, "https://project.invalid/" + filename);
      const path = decodeURIComponent(url.pathname.slice(1));
      const data = (reference.startsWith("/") ? assets.get("public/" + path) : undefined) ?? assets.get(path);
      return data ? data + url.hash : reference;
    } catch { return reference; }
  };
  const css = (text: string) => text.replace(/url\(\s*(["']?)([^)"'\s]+)\1\s*\)/gi, (_match, quote: string, ref: string) => `url(${quote}${resolve(ref)}${quote})`);
  if (kind === "css") return css(source);
  return source.replace(/<[^>]+>/g, tag => tag.replace(/(\ssrcset\s*=\s*)(["'])(.*?)\2/gi,
    (_match, prefix: string, quote: string, candidates: string) => prefix + quote + rewriteSrcset(candidates, resolve) + quote)
    .replace(/(\s(?:src|href|poster)\s*=\s*)(["'])(.*?)\2/gi,
      (_match, prefix: string, quote: string, ref: string) => prefix + quote + resolve(ref) + quote))
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi, (_match, open: string, body: string, close: string) => open + css(body) + close);
}

function packageName(pkg: string) {
  return pkg.startsWith("@") ? pkg.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : pkg.split("@")[0];
}

/** A self-contained HTML document except for explicitly configured CDN resources. */
export function portablePlaygroundHtml(compiled: SandboxProject): string {
  const config = playgroundConfig(compiled);
  const imports: Record<string, string> = {};
  for (const pkg of compiled.packages) {
    const name = packageName(pkg);
    const pinned = studioCdnUrl(name, compiled);
    imports[name] = pinned ?? `https://esm.sh/${pkg}`;
    const versioned = pinned?.split("?")[0] ?? `https://esm.sh/${pkg}`;
    imports[`${name}/`] = `${versioned}/`;
  }
  const pages = compiled.files.filter(f => f.lang === "html" && !f.content.startsWith("data:") && /\.html?$/i.test(f.name));
  const selected = pages.find(f => f.name === compiled.previewDocument) ?? pages.find(f => f.name === "index.html") ?? pages[0];
  const portableNavigation = (source: string) => source.replace(/(<a\b[^>]*\bhref\s*=\s*)(["'])(\/(?!\/)[^"']*)\2/gi, (match, prefix: string, quote: string, href: string) => {
    if (!selected) return match;
    try {
      const url = new URL(href, "https://project.invalid");
      const path = decodeURIComponent(url.pathname.slice(1)) || "index.html";
      if (!pages.some(page => page.name === path)) return match;
      const from = selected.name.split("/").slice(0, -1);
      const to = path.split("/");
      while (from.length && to.length > 1 && from[0] === to[0]) { from.shift(); to.shift(); }
      const relative = "../".repeat(from.length) + to.map(part => encodeURIComponent(part)).join("/");
      return prefix + quote + relative + url.search + url.hash + quote;
    } catch { return match; }
  });
  const stripCompiledReferences = (source: string) => source
    .replace(/<script\b(?=[^>]*\bsrc=["']([^"']+)["'])[^>]*>[\s\S]*?<\/script\s*>/gi, (tag, src: string) => /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(src) ? tag : "")
    .replace(/<link\b(?=[^>]*\brel=["']stylesheet["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/gi, (tag, href: string) => /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href) ? tag : "")
    .replace(/<script\b(?=[^>]*\btype=["']module["'])(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script\s*>/gi, match => compiled.compiledDocumentModules ? "" : match);
  const authoredHead = selected ? inlinePortableAssets(selected.content.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1] ?? "", selected.name, compiled.files, "html") : "";
  const pageTitle = authoredHead.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1];
  const head = stripCompiledReferences(authoredHead).replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, "")
    .replace(/<meta\b[^>]*\b(?:charset|name=["']viewport["'])[^>]*>/gi, "");
  const html = (selected ? [selected] : []).map(f => {
    const content = inlinePortableAssets(f.content, f.name, compiled.files, "html");
    const body = content.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? content.replace(/<!doctype[^>]*>|<\/?(?:html|head|body)\b[^>]*>|<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, "");
    return portableNavigation(stripCompiledReferences(body));
  }).join("\n");
  const css = compiled.files.filter(f => f.lang === "css").map(f => inlinePortableAssets(f.content, f.name, compiled.files, "css")).join("\n").replace(/<\/style/gi, "<\\/style");
  const js = compiled.files.find(f => f.name === compiled.entryFile && f.lang === "js") ?? compiled.files.find(f => f.lang === "js" && !f.content.startsWith("data:"));
  const script = js ? js.content.replace(/<\/script/gi, "<\\/script") : "";
  return `<!doctype html>
<html lang="${escapeAttribute(config.language)}" class="${escapeAttribute(config.htmlClass)}">
<head><meta charset="utf-8">${config.viewport ? '<meta name="viewport" content="width=device-width, initial-scale=1">' : ""}
<title>${pageTitle ?? escapeAttribute(config.title || compiled.name)}</title>
${config.head}
${head}
<script type="importmap">${JSON.stringify({ imports }).replace(/</g, "\\u003c")}</script>
${compiled.tailwind ? '<script src="https://cdn.tailwindcss.com"></script>' : ""}
${resourceTags(config.resources)}
<style>${css}</style></head>
<body class="${escapeAttribute(config.bodyClass)}">${html}
${script ? `<script type="module">${script}</script>` : ""}
</body></html>`;
}

export async function buildPlaygroundExport(project: SandboxProject) {
  const compiled = await compileSandboxProject(await preparePlaygroundProject(project));
  const html = portablePlaygroundHtml(compiled);
  const external = Boolean(compiled.packages.length || playgroundConfig(project).resources.some(r => r.enabled) || project.tailwind);
  return {
    html, compiled,
    readme: `# ${project.name}\n\nOpen dist/index.html in a modern browser.\n\n${external ? "This build uses external CDN resources and requires an internet connection." : "No external dependencies are configured."}\n\nOriginal editable files are in src/. The playground.json file preserves project settings.\n`,
  };
}

/** Build each authored HTML page independently, retaining its relative path. */
export async function buildPlaygroundPages(project: SandboxProject, signal?: AbortSignal) {
  const pages = project.files.filter(file => file.lang === "html" && /\.html?$/i.test(file.name) && !file.content.startsWith("data:"));
  if (pages.length > 24) throw new Error("Portable builds support up to 24 HTML pages.");
  if (!pages.length) return [{ name: "index.html", html: (await buildPlaygroundExport(project)).html }];
  const output: { name: string; html: string }[] = [];
  for (const page of pages) {
    signal?.throwIfAborted();
    const prepared = await preparePlaygroundProject({ ...project, previewDocument: page.name });
    // The Classic workspace implicitly attaches script.js even for projects
    // created before playground configuration was persisted.
    const classicEntry = pages.length === 1 && !/<script\b[^>]*(?:\bsrc=["']([^"']+)["']|\btype\s*=\s*["']module["'])[^>]*>/i.test(page.content)
      ? prepared.files.find(file => file.name === (prepared.entryFile ?? "script.js") && file.lang === "js")?.name : undefined;
    const compiled = await compileSandboxProject(prepared, classicEntry, signal);
    signal?.throwIfAborted();
    output.push({ name: page.name, html: portablePlaygroundHtml({ ...compiled, previewDocument: page.name }) });
  }
  return output;
}
