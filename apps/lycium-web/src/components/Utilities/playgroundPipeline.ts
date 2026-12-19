import { DEFAULT_CSS_PROCESSING, processPlaygroundCss, type CssProcessing } from "./playgroundCssProcessing";
import type { SandboxProject } from "./codePlaygroundHelpers";

export interface PlaygroundResource {
  id: string;
  url: string;
  kind: "css" | "script" | "module" | "asset";
  enabled: boolean;
}

export interface PlaygroundConfig {
  html: "html" | "markdown" | "pug";
  css: "css" | "scss" | "sass" | "less" | "stylus";
  javascript: "javascript" | "typescript" | "jsx" | "tsx" | "coffee";
  title: string;
  language: string;
  htmlClass: string;
  bodyClass: string;
  head: string;
  viewport: boolean;
  resources: PlaygroundResource[];
  cssProcessing?: CssProcessing;
}

export const DEFAULT_PLAYGROUND_CONFIG: PlaygroundConfig = {
  html: "html", css: "css", javascript: "javascript", title: "",
  language: "en", htmlClass: "", bodyClass: "", head: "", viewport: true, resources: [],
};

export function playgroundConfig(project: SandboxProject): PlaygroundConfig {
  return { ...DEFAULT_PLAYGROUND_CONFIG, ...project.playground, cssProcessing: { ...DEFAULT_CSS_PROCESSING, ...project.playground?.cssProcessing }, resources: project.playground?.resources ?? [] };
}

export function safeResourceUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

/** Report only versions explicitly pinned in common CDN URL formats. */
export function resourceVersion(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "cdn.jsdelivr.net") {
      const match = parsed.pathname.match(/^\/npm\/(?:@[^/]+\/)?[^/@]+@(\d[^/]*)(?:\/|$)/);
      return match?.[1] ?? null;
    }
    if (parsed.hostname === "unpkg.com" || parsed.hostname === "esm.sh") {
      return parsed.pathname.match(/^\/(?:@[^/]+\/)?[^/@]+@(\d[^/]*)(?:\/|$)/)?.[1] ?? null;
    }
  } catch { /* not a versioned URL */ }
  return null;
}

export function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export const PLAYGROUND_LIBRARIES: { name: string; kind: PlaygroundResource["kind"]; url: string; license: string }[] = [
  { name: "React 18", kind: "script", url: "https://unpkg.com/react@18.3.1/umd/react.production.min.js", license: "MIT" },
  { name: "React DOM 18", kind: "script", url: "https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js", license: "MIT" },
  { name: "jQuery 3", kind: "script", url: "https://code.jquery.com/jquery-3.7.1.min.js", license: "MIT" },
  { name: "Bootstrap 5 CSS", kind: "css", url: "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css", license: "MIT" },
  { name: "Bootstrap 5 JS", kind: "script", url: "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js", license: "MIT" },
  { name: "Chart.js 4", kind: "script", url: "https://cdn.jsdelivr.net/npm/chart.js@4.4.9/dist/chart.umd.js", license: "MIT" },
  { name: "Three.js 0.180", kind: "module", url: "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js", license: "MIT" },
  { name: "GSAP 3", kind: "script", url: "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js", license: "GSAP standard license" },
];

export function resourceTags(resources: PlaygroundResource[]): string {
  const seen = new Set<string>();
  return resources.filter(r => r.enabled).map(resource => {
    const url = safeResourceUrl(resource.url);
    if (!url) throw new Error("External resources must use an HTTPS URL without credentials.");
    const key = `${resource.kind}:${url}`;
    if (seen.has(key)) throw new Error(`Duplicate external ${resource.kind} resource: ${url}`);
    seen.add(key);
    const escaped = escapeAttribute(url);
    if (resource.kind === "css") return `<link data-lycium-resource="${escapeAttribute(resource.id)}" rel="stylesheet" href="${escaped}">`;
    if (resource.kind === "script") return `<script data-lycium-resource="${escapeAttribute(resource.id)}" src="${escaped}"></script>`;
    if (resource.kind === "module") return `<script data-lycium-resource="${escapeAttribute(resource.id)}" type="module" src="${escaped}"></script>`;
    return `<link rel="prefetch" href="${escaped}">`;
  }).join("\n");
}

/** Transform only the preview copy. The user's original files remain authoritative. */
export async function preparePlaygroundProject(project: SandboxProject): Promise<SandboxProject> {
  const config = playgroundConfig(project);
  if (!project.playground) return project;
  const files = await Promise.all(project.files.map(async file => {
    if (file.content.startsWith("data:")) return file;
    if (file.lang === "html" && config.html === "pug") {
      const { compilePlaygroundPug } = await import("./playgroundPug");
      return { ...file, name: file.name.replace(/\.[^.]+$/, ".html"), content: await compilePlaygroundPug(file.content) };
    }
    if (file.lang === "html" && config.html === "markdown") {
      const { marked } = await import("marked");
      return { ...file, content: await marked.parse(file.content) };
    }
    if (file.lang === "css" && config.css !== "css") {
      if (config.css === "stylus") {
        const { compilePlaygroundStylus } = await import("./playgroundStylus");
        return { ...file, name: file.name.replace(/\.[^.]+$/, ".css"), content: await compilePlaygroundStylus(file.content) };
      }
      if (config.css === "less") {
        if (/@(?:import|plugin)\b/i.test(file.content)) throw new Error("Less imports and plugins are unavailable in the browser playground.");
        const less = (await import("less")).default;
        const result = await less.render(file.content, { javascriptEnabled: false });
        return { ...file, name: file.name.replace(/\.[^.]+$/, ".css"), content: result.css };
      }
      if (/@(?:import|use|forward)\s+["'](?!sass:)/i.test(file.content)) throw new Error("External Sass imports are unavailable in the browser playground.");
      const sass = await import("sass");
      const result = sass.compileString(file.content, { syntax: config.css === "sass" ? "indented" : "scss" });
      return { ...file, name: file.name.replace(/\.[^.]+$/, ".css"), content: result.css };
    }
    if (file.lang === "js" && config.javascript === "coffee" && (file.name === "script.js" || /\.coffee$/i.test(file.name))) {
      const coffee = await import("coffeescript");
      return { ...file, name: file.name.replace(/\.coffee$/i, ".js"), content: coffee.compile(file.content, { bare: true }) };
    }
    if (file.lang === "js" && config.javascript !== "javascript" && config.javascript !== "coffee" && file.name === "script.js") {
      return { ...file, name: `script.${{ typescript: "ts", jsx: "jsx", tsx: "tsx" }[config.javascript]}` };
    }
    return file;
  }));
  const renamedEntry = project.entryFile === "script.js" ? files.find(f => f.id === project.files.find(o => o.name === "script.js")?.id)?.name : project.entryFile;
  const processing = config.cssProcessing ?? DEFAULT_CSS_PROCESSING;
  if (processing.prefixes || processing.nesting || processing.reset !== "none") {
    const cssFiles = files.filter(f => f.lang === "css" && !f.content.startsWith("data:"));
    const content = await processPlaygroundCss(cssFiles.map(f => f.content).join("\n"), processing, "styles.css");
    if (cssFiles.length) {
      const first = cssFiles[0];
      return { ...project, entryFile: renamedEntry, files: files.filter(f => f.lang !== "css" || f.content.startsWith("data:") || f.id === first.id).map(f => f.id === first.id ? { ...f, content } : f) };
    }
    files.push({ id: "processed-css", name: "styles.css", lang: "css", content });
  }
  return { ...project, files, entryFile: renamedEntry };
}
