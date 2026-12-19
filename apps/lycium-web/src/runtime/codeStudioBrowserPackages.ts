import { maxSatisfying, satisfies, valid, validRange } from "semver";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { inspectStudioDependencies } from "./codeStudioDependencies";

type PackageMetadata = { versions?: Record<string, { license?: string; dist?: { integrity?: string }; dependencies?: Record<string, string>; peerDependencies?: Record<string, string> }> };
const validIntegrity = (value: unknown): value is string => typeof value === "string" && /^sha(?:256|384|512)-[A-Za-z0-9+/]+={0,2}$/.test(value);
// Session-only cache, scoped to the fetch implementation. Explicitly bounded;
// failures and aborted requests are never cached. Locks remain authoritative.
const metadataCaches = new WeakMap<typeof fetch, Map<string, { value: PackageMetadata; expires: number }>>();
function metadataCache() {
  let cache = metadataCaches.get(fetch);
  if (!cache) { cache = new Map(); metadataCaches.set(fetch, cache); }
  return cache;
}
export function clearBrowserPackageCache() { metadataCaches.delete(fetch); }

/** Retry transient registry failures only. Aborts and permanent HTTP errors remain final. */
async function fetchRegistryMetadata(url: string, signal?: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    let response: Response | undefined;
    try {
      response = await fetch(url, {
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
        redirect: "error", headers: { Accept: "application/vnd.npm.install-v1+json" },
      });
    } catch (error) {
      signal?.throwIfAborted();
      if (attempt >= 2) throw error;
    }
    if (response && (![429, 502, 503, 504].includes(response.status) || attempt >= 2)) return response;
    await response?.body?.cancel();
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => { clearTimeout(timer); reject(signal?.reason); };
      const timer = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, 150 * 2 ** attempt);
      signal?.addEventListener("abort", onAbort, { once: true });
      if (signal?.aborted) onAbort();
    });
  }
}

/** Validate a saved browser lock without contacting the registry or changing versions. */
export function validateFrozenBrowserLock(project: SandboxProject): NonNullable<SandboxProject["browserPackageLock"]> {
  const report = inspectStudioDependencies(project);
  if (report.errors.length) throw new Error(report.errors.join(" "));
  const lock = project.browserPackageLock ?? {};
  const declared = new Map(report.packages.map(item => [item.name, item.requested]));
  for (const name of Object.keys(lock)) if (!declared.has(name)) throw new Error("Stale browser lock entry: " + name);
  for (const [name, requested] of declared) {
    const entry = lock[name];
    const range = requested === "latest" ? "*" : requested;
    if (!entry || entry.requested !== requested || !valid(entry.version) || !validRange(range) || !satisfies(entry.version, range)) {
      throw new Error("Missing or stale browser lock entry: " + name);
    }
    const pins = entry.resolvedDependencies ?? {};
    for (const [dependency, requirement] of Object.entries(entry.dependencies ?? {})) {
      const version = pins[dependency];
      if (!version || !valid(version) || !validRange(requirement) || !satisfies(version, requirement)) {
        throw new Error("Missing or incompatible locked dependency " + dependency + " in " + name);
      }
    }
    for (const [dependency, version] of Object.entries(pins)) {
      if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(dependency) || !valid(version)) throw new Error("Invalid browser dependency pin in " + name);
    }
  }
  return structuredClone(lock);
}

/** Audit exact registry metadata against a saved lock; never rewrites the lock. */
export async function auditBrowserLock(project: SandboxProject, signal?: AbortSignal) {
  const lock = validateFrozenBrowserLock(project);
  const metadata = new Map<string, Promise<PackageMetadata>>();
  const checked: { name: string; version: string; integrityVerified: boolean }[] = [];
  async function inspect(name: string, version: string) {
    signal?.throwIfAborted();
    if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || !valid(version)) throw new Error("Invalid locked package.");
    const key = name + "@" + version;
    if (!metadata.has(key)) {
      if (metadata.size >= 200) throw new Error("Browser lock audit exceeds 200 packages.");
      metadata.set(key, (async () => {
        const response = await fetch("https://registry.npmjs.org/" + encodeURIComponent(name) + "/" + version, { signal, redirect: "error" });
        if (!response.ok) throw new Error("Registry audit failed for " + key + " (" + response.status + ").");
        const selected = await response.json() as NonNullable<PackageMetadata["versions"]>[string] & { name?: string; version?: string };
        if (selected.name !== name || selected.version !== version) throw new Error("Registry identity mismatch for " + key);
        checked.push({ name, version, integrityVerified: false });
        return { versions: { [version]: selected } };
      })());
    }
    return (await metadata.get(key)!)!.versions![version]!;
  }
  for (const [root, entry] of Object.entries(lock)) {
    const selected = await inspect(root, entry.version);
    const actualIntegrity = selected.dist?.integrity;
    if (entry.integrity && (!validIntegrity(actualIntegrity) || entry.integrity !== actualIntegrity)) throw new Error("Registry integrity mismatch for " + root);
    const record = checked.find(item => item.name === root && item.version === entry.version);
    if (record) record.integrityVerified = Boolean(entry.integrity);
    const sorted = (value: Record<string, string> | undefined) => JSON.stringify(Object.entries(value ?? {}).sort(([a], [b]) => a.localeCompare(b)));
    if (sorted(selected.dependencies) !== sorted(entry.dependencies) || sorted(selected.peerDependencies) !== sorted(entry.peerDependencies)) {
      throw new Error("Registry dependency metadata mismatch for " + root);
    }
    const pins = entry.resolvedDependencies ?? {};
    const queue = Object.entries(selected.dependencies ?? {});
    const visited = new Set<string>();
    for (let index = 0; index < queue.length; index++) {
      if (index > 1000) throw new Error("Browser lock audit exceeds traversal limits.");
      const [name, range] = queue[index]!;
      if (name === root) continue;
      const version = pins[name];
      if (!version || !validRange(range) || !satisfies(version, range)) throw new Error("Missing or incompatible locked dependency " + name + " in " + root);
      if (visited.has(name)) continue;
      visited.add(name);
      const child = await inspect(name, version);
      queue.push(...Object.entries(child.dependencies ?? {}));
    }
  }
  return { packages: checked, metadataOnly: true as const };
}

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

/** Resolve a bounded, flat browser dependency graph. No package scripts are executed. */
export async function resolveBrowserPackages(project: SandboxProject, signal?: AbortSignal): Promise<NonNullable<SandboxProject["browserPackageLock"]>> {
  const report = inspectStudioDependencies(project);
  const declarationErrors = report.errors.filter(error => !error.startsWith("Peer dependency "));
  if (declarationErrors.length) throw new Error(declarationErrors.join(" "));
  const lock: NonNullable<SandboxProject["browserPackageLock"]> = {};
  const cache = new Map<string, PackageMetadata>();
  async function resolve(name: string, requested: string) {
    signal?.throwIfAborted();
    const range = requested === "latest" ? "*" : requested;
    if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || !validRange(range)) throw new Error("Unsupported browser dependency " + name + "@" + requested);
    let metadata = cache.get(name);
    if (!metadata) {
      if (cache.size >= 200) throw new Error("Browser dependency graph exceeds 200 packages.");
      const shared = metadataCache();
      const saved = shared.get(name);
      if (saved && saved.expires > Date.now()) metadata = saved.value;
      else {
        shared.delete(name);
        const response = await fetchRegistryMetadata("https://registry.npmjs.org/" + encodeURIComponent(name), signal);
        if (!response.ok) throw new Error("Registry lookup failed for " + name + " (" + response.status + ")");
        metadata = await response.json() as PackageMetadata;
        signal?.throwIfAborted();
        // Large package histories are useful for this run, but not retained.
        if (Object.keys(metadata.versions ?? {}).length <= 500) {
          if (shared.size >= 32) shared.delete(shared.keys().next().value!);
          shared.set(name, { value: metadata, expires: Date.now() + 60_000 });
        }
      }
      cache.set(name, metadata);
    }
    const version = maxSatisfying(Object.keys(metadata.versions ?? {}), range);
    if (!version || !valid(version)) throw new Error("No matching version for " + name + "@" + requested);
    return { version, selected: metadata.versions?.[version] };
  }
  for (const item of report.packages) {
    const { version, selected } = await resolve(item.name, item.requested);
    lock[item.name] = { requested: item.requested, version, license: selected?.license,
      ...(validIntegrity(selected?.dist?.integrity) ? { integrity: selected.dist.integrity } : {}),
      dependencies: selected?.dependencies, peerDependencies: selected?.peerDependencies };
  }
  for (const [root, entry] of Object.entries(lock)) {
    const pins: Record<string, string> = {};
    const queue = Object.entries(entry.dependencies ?? {}).map(([name, range]) => ({ name, range, depth: 1 }));
    for (let index = 0; index < queue.length; index++) {
      const { name, range, depth } = queue[index]!;
      if (depth > 20 || queue.length > 1000) throw new Error("Browser dependency graph exceeds traversal limits.");
      if (name === root) continue;
      const direct = lock[name];
      const version = direct && validRange(range) && satisfies(direct.version, range) ? direct.version : (await resolve(name, range)).version;
      if (pins[name]) {
        if (!satisfies(pins[name]!, range)) throw new Error("Conflicting browser dependency versions for " + name + " in " + root);
        continue;
      }
      pins[name] = version;
      const selected = cache.get(name)?.versions?.[version];
      for (const [child, childRange] of Object.entries(selected?.dependencies ?? {})) queue.push({ name: child, range: childRange, depth: depth + 1 });
    }
    if (Object.keys(pins).length) entry.resolvedDependencies = pins;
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
  const queue = Object.entries(lock).map(([name, entry]) => ({ name, version: entry.version, fallback: false }));
  const visited = new Set<string>();
  for (let index = 0; index < queue.length; index++) {
    const { name, version, fallback } = queue[index]!;
    if (visited.has(name)) continue;
    visited.add(name);
    if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || !valid(version)) throw new Error("Invalid locked package.");
    const base = "https://unpkg.com/" + name + "@" + version;
    const response = await fetch(base + "/?meta", { signal, redirect: "error" });
    if (!response.ok) throw new Error("Declaration inventory unavailable for " + name);
    const inventory = await response.json() as { files?: { path: string; size: number }[] };
    const selected = (inventory.files ?? []).filter(file => /(?:\.d\.[cm]?ts|\/package\.json)$/.test(file.path) && !file.path.includes("..") && !file.path.includes("\\"));
    if (!fallback && !name.startsWith("@types/") && !selected.some(file => /\.d\.[cm]?ts$/.test(file.path))) {
      const typeName = "@types/" + name.replace(/^@/, "").replace("/", "__");
      const response = await fetch("https://registry.npmjs.org/" + encodeURIComponent(typeName) + "/latest", { signal, redirect: "error" });
      if (response.ok) {
        const metadata = await response.json() as { version?: string };
        if (metadata.version && valid(metadata.version)) queue.push({ name: typeName, version: metadata.version, fallback: true });
      } else if (response.status !== 404) throw new Error("Type package lookup failed for " + name);
    }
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
