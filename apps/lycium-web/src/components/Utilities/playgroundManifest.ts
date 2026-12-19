import type { SandboxProject } from "./codePlaygroundHelpers";
import { DEFAULT_PLAYGROUND_CONFIG, safeResourceUrl, type PlaygroundConfig } from "./playgroundPipeline";
import { valid } from "semver";

const record = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object" && !Array.isArray(value));
const safePath = (path: string) => path.length > 0 && !/[\\\x00-\x1f]/.test(path) && !/^(?:\/|[a-z]:)/i.test(path) && path.split("/").every(part => part && part !== "." && part !== "..");

/** Treat exported manifests as untrusted input, not as application state. */
export function parsePlaygroundManifest(value: unknown): SandboxProject {
  if (!record(value) || !Array.isArray(value.files) || !value.files.length || value.files.length > 512) throw new Error("Invalid playground manifest.");
  const paths = new Set<string>();
  const files = value.files.map((file: unknown) => {
    if (!record(file) || typeof file.name !== "string" || !safePath(file.name) || typeof file.content !== "string" || !["html", "css", "js"].includes(String(file.lang))) throw new Error("Invalid playground file.");
    const key = file.name.toLowerCase();
    if (paths.has(key)) throw new Error(`Conflicting archive path: ${file.name}`);
    paths.add(key);
    return { id: crypto.randomUUID(), name: file.name, lang: file.lang as "html" | "css" | "js", content: file.content };
  });
  const packages = Array.isArray(value.packages) ? value.packages : [];
  if (!packages.every((p: unknown) => typeof p === "string" && /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+(?:@[\d~^*xX.<>|= +a-z-]+)?$/i.test(p))) throw new Error("Invalid playground packages.");
  const project: SandboxProject = { id: crypto.randomUUID(), name: typeof value.name === "string" && value.name.trim() ? value.name : "Imported playground", files, packages };
  if (value.folders !== undefined) {
    if (!Array.isArray(value.folders) || value.folders.length > 512 || !value.folders.every((p: unknown) => typeof p === "string" && safePath(p))) throw new Error("Invalid playground folders.");
    project.folders = value.folders;
  }
  if (value.entryFile !== undefined) {
    if (typeof value.entryFile !== "string" || !files.some(f => f.name === value.entryFile)) throw new Error("Invalid playground entry file.");
    project.entryFile = value.entryFile;
  }
  if (typeof value.tailwind === "boolean") project.tailwind = value.tailwind;
  const stringMap = (v: unknown): v is Record<string, string> => record(v) && Object.entries(v).every(([k, item]) => /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(k) && typeof item === "string");
  if (value.browserPackageLock !== undefined) {
    if (!record(value.browserPackageLock)) throw new Error("Invalid playground package lock.");
    const lock: NonNullable<SandboxProject["browserPackageLock"]> = {};
    for (const [name, item] of Object.entries(value.browserPackageLock)) {
      if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || !record(item) || typeof item.requested !== "string" || typeof item.version !== "string" || !valid(item.version)) throw new Error("Invalid playground package lock.");
      const entry: typeof lock[string] = { requested: item.requested, version: item.version };
      if (typeof item.license === "string") entry.license = item.license;
      for (const key of ["dependencies", "peerDependencies", "resolvedDependencies"] as const) {
        if (item[key] !== undefined) {
          if (!stringMap(item[key])) throw new Error("Invalid playground package dependencies.");
          entry[key] = item[key];
        }
      }
      lock[name] = entry;
    }
    project.browserPackageLock = lock;
  }
  if (value.browserTypeFiles !== undefined) {
    if (!record(value.browserTypeFiles)) throw new Error("Invalid playground type snapshots.");
    const entries = Object.entries(value.browserTypeFiles);
    let size = 0;
    if (entries.length > 100) throw new Error("Invalid playground type snapshots.");
    const types: Record<string, string> = {};
    for (const [path, content] of entries) {
      if (!safePath(path) || !path.startsWith("node_modules/") || !/\.d\.[cm]?ts$/.test(path) || typeof content !== "string") throw new Error("Invalid playground type snapshot.");
      size += new TextEncoder().encode(content).byteLength;
      if (size > 2 * 1024 * 1024) throw new Error("Playground type snapshots exceed 2 MiB.");
      types[path] = content;
    }
    project.browserTypeFiles = types;
  }
  if (value.playground !== undefined) {
    const config = value.playground;
    if (!record(config) || !["html", "markdown", "pug"].includes(String(config.html)) || !["css", "scss", "sass", "less", "stylus"].includes(String(config.css)) || !["javascript", "typescript", "jsx", "tsx", "coffee"].includes(String(config.javascript))) throw new Error("Invalid playground configuration.");
    const restored: PlaygroundConfig = { ...structuredClone(DEFAULT_PLAYGROUND_CONFIG), html: config.html as PlaygroundConfig["html"], css: config.css as PlaygroundConfig["css"], javascript: config.javascript as PlaygroundConfig["javascript"] };
    for (const key of ["title", "language", "htmlClass", "bodyClass", "head"] as const) if (typeof config[key] === "string") restored[key] = config[key];
    if (typeof config.viewport === "boolean") restored.viewport = config.viewport;
    if (config.resources !== undefined) {
      if (!Array.isArray(config.resources) || config.resources.length > 100) throw new Error("Invalid playground resources.");
      restored.resources = config.resources.map((r: unknown) => {
        if (!record(r) || typeof r.url !== "string" || !safeResourceUrl(r.url) || typeof r.id !== "string" || typeof r.enabled !== "boolean" || !["css", "script", "module", "asset"].includes(String(r.kind))) throw new Error("Invalid playground resource.");
        return { id: r.id, url: r.url, enabled: r.enabled, kind: r.kind as PlaygroundConfig["resources"][number]["kind"] };
      });
    }
    if (config.cssProcessing !== undefined) {
      const css = config.cssProcessing;
      if (!record(css) || !["none", "normalize", "reset"].includes(String(css.reset)) || !["reset-first", "reset-last"].includes(String(css.order)) || typeof css.prefixes !== "boolean" || (css.nesting !== undefined && typeof css.nesting !== "boolean")) throw new Error("Invalid CSS processing configuration.");
      restored.cssProcessing = { reset: css.reset as NonNullable<PlaygroundConfig["cssProcessing"]>["reset"], order: css.order as NonNullable<PlaygroundConfig["cssProcessing"]>["order"], prefixes: css.prefixes, nesting: css.nesting as boolean | undefined };
    }
    project.playground = restored;
  }
  return project;
}
