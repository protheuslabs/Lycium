import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { satisfies, valid } from "semver";
import { inspectStudioDependencies } from "./codeStudioDependencies";

/** Explicit stylesheet subpaths are files, not JavaScript modules. */
export function studioPackageStylesheetUrl(specifier: string, project: SandboxProject): string | null {
  const match = specifier.match(/^((?:@[a-z0-9._-]+\/)?[a-z0-9._-]+)\/([a-z0-9._/-]+\.css)$/i);
  if (!match || match[2]!.split("/").some(part => !part || part === "." || part === "..")) return null;
  const name = match[1]!;
  const declared = inspectStudioDependencies(project).packages.find(item => item.name === name);
  if (!declared) return null;
  const lock = project.browserPackageLock?.[name];
  const version = lock && lock.requested === declared.requested && valid(lock.version) ? lock.version : declared.requested;
  if (!valid(version)) return null;
  return "https://cdn.jsdelivr.net/npm/" + name + "@" + version + "/" + match[2];
}

/** Pin shared dependencies in esm.sh's generated module graph, including subpath imports. */
export function studioCdnUrl(specifier: string, project: SandboxProject): string | null {
  const match = specifier.match(/^((?:@[a-z0-9._-]+\/)?[a-z0-9._-]+)(\/[^?#]*)?$/i);
  if (!match || match[2]?.split("/").includes("..")) return null;
  const name = match[1]!;
  const lock = project.browserPackageLock?.[name];
  const declared = new Map(inspectStudioDependencies(project).packages.map(item => [item.name, item.requested]));
  if (!lock || declared.get(name) !== lock.requested || !valid(lock.version)) return null;
  const dependencies = { ...lock.dependencies, ...lock.peerDependencies };
  const pins = Object.keys(dependencies).sort().flatMap(dependency => {
    const entry = project.browserPackageLock?.[dependency];
    const range = dependencies[dependency];
    return entry && declared.get(dependency) === entry.requested && valid(entry.version) && range && satisfies(entry.version, range) ? [dependency + "@" + entry.version] : [];
  });
  for (const [dependency, version] of Object.entries(lock.resolvedDependencies ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    if (/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(dependency) && valid(version) && !pins.some(pin => pin.startsWith(dependency + "@"))) pins.push(dependency + "@" + version);
  }
  const query = pins.length ? "?deps=" + encodeURIComponent(pins.join(",")) : "";
  return "https://esm.sh/" + name + "@" + lock.version + (match[2] ?? "") + query;
}
