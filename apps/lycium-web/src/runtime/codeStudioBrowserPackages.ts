import { maxSatisfying, valid, validRange } from "semver";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { inspectStudioDependencies } from "./codeStudioDependencies";

export async function discoverBrowserPackages(query: string, signal?: AbortSignal) {
  const term = query.trim().slice(0, 100);
  if (!term) return [];
  const response = await fetch("https://registry.npmjs.org/-/v1/search?size=12&text=" + encodeURIComponent(term), { signal, redirect: "error" });
  if (!response.ok) throw new Error("Package search failed (" + response.status + ").");
  const data = await response.json() as { objects?: { package?: { name?: string; version?: string; description?: string; license?: string } }[] };
  return (data.objects ?? []).flatMap(item => {
    const pkg = item.package;
    return pkg?.name && pkg.version && /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(pkg.name) && valid(pkg.version)
      ? [{ name: pkg.name, version: pkg.version, description: pkg.description?.slice(0, 240), license: pkg.license }] : [];
  });
}

/** Resolve direct browser dependencies only. No install scripts or transitive lock guarantee. */
export async function resolveBrowserPackages(project: SandboxProject, signal?: AbortSignal): Promise<NonNullable<SandboxProject["browserPackageLock"]>> {
  const report = inspectStudioDependencies(project);
  const declarationErrors = report.errors.filter(error => !error.startsWith("Peer dependency "));
  if (declarationErrors.length) throw new Error(declarationErrors.join(" "));
  const lock: NonNullable<SandboxProject["browserPackageLock"]> = {};
  for (const item of report.packages) {
    const range = item.requested === "latest" ? "*" : item.requested;
    if (!validRange(range)) throw new Error("Unsupported version range for " + item.name);
    const response = await fetch("https://registry.npmjs.org/" + encodeURIComponent(item.name), {
      signal, headers: { Accept: "application/vnd.npm.install-v1+json" },
    });
    if (!response.ok) throw new Error("Registry lookup failed for " + item.name + " (" + response.status + ")");
    const metadata = await response.json() as { versions?: Record<string, { license?: string; dependencies?: Record<string, string>; peerDependencies?: Record<string, string> }> };
    const version = maxSatisfying(Object.keys(metadata.versions ?? {}), range);
    if (!version || !valid(version)) throw new Error("No matching version for " + item.name + "@" + item.requested);
    const selected = metadata.versions?.[version];
    lock[item.name] = { requested: item.requested, version, license: selected?.license,
      dependencies: selected?.dependencies, peerDependencies: selected?.peerDependencies };
  }
  return lock;
}

export function lockedBrowserSpecifier(name: string, requested: string, lock: SandboxProject["browserPackageLock"]) {
  const entry = lock?.[name];
  return entry && entry.requested === requested ? name + "@" + entry.version : name + (requested === "latest" ? "" : "@" + requested);
}

/** Fetch declaration snapshots only; never execute package code or install scripts. */
export async function fetchBrowserTypeFiles(lock: NonNullable<SandboxProject["browserPackageLock"]>, signal?: AbortSignal) {
  const files: Record<string, string> = {};
  let total = 0;
  let count = 0;
  for (const [name, entry] of Object.entries(lock)) {
    if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || !valid(entry.version)) throw new Error("Invalid locked package.");
    const base = "https://unpkg.com/" + name + "@" + entry.version;
    const response = await fetch(base + "/?meta", { signal, redirect: "error" });
    if (!response.ok) throw new Error("Declaration inventory unavailable for " + name);
    const inventory = await response.json() as { files?: { path: string; size: number }[] };
    const selected = (inventory.files ?? []).filter(file => /(?:\.d\.[cm]?ts|\/package\.json)$/.test(file.path) && !file.path.includes("..") && !file.path.includes("\\"));
    if (selected.length + count > 100 || selected.reduce((sum, file) => sum + file.size, 0) + total > 2_000_000) throw new Error("Declaration snapshot exceeds the 100-file / 2 MB limit.");
    for (const file of selected) {
      if (!/^\/[a-zA-Z0-9_@./-]+$/.test(file.path)) continue;
      const result = await fetch(base + file.path, { signal, redirect: "error" });
      if (!result.ok) throw new Error("Declaration download failed for " + name);
      const content = await result.text();
      total += new TextEncoder().encode(content).length;
      if (total > 2_000_000) throw new Error("Declaration snapshot exceeds the 2 MB limit.");
      files["node_modules/" + name + file.path] = content;
      count++;
    }
  }
  return files;
}

export function studioLanguageFiles(project: SandboxProject) {
  return [...project.files, ...Object.entries(project.browserTypeFiles ?? {}).map(([name, content]) => ({
    id: "declaration:" + name, name, content, lang: "js" as const,
  }))];
}
