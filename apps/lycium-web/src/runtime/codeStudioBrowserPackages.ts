import { maxSatisfying, valid, validRange } from "semver";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { inspectStudioDependencies } from "./codeStudioDependencies";

/** Resolve direct browser dependencies only. No install scripts or transitive lock guarantee. */
export async function resolveBrowserPackages(project: SandboxProject, signal?: AbortSignal): Promise<NonNullable<SandboxProject["browserPackageLock"]>> {
  const report = inspectStudioDependencies(project);
  if (report.errors.length) throw new Error(report.errors.join(" "));
  const lock: NonNullable<SandboxProject["browserPackageLock"]> = {};
  for (const item of report.packages) {
    const range = item.requested === "latest" ? "*" : item.requested;
    if (!validRange(range)) throw new Error("Unsupported version range for " + item.name);
    const response = await fetch("https://registry.npmjs.org/" + encodeURIComponent(item.name), {
      signal, headers: { Accept: "application/vnd.npm.install-v1+json" },
    });
    if (!response.ok) throw new Error("Registry lookup failed for " + item.name + " (" + response.status + ")");
    const metadata = await response.json() as { versions?: Record<string, { license?: string }> };
    const version = maxSatisfying(Object.keys(metadata.versions ?? {}), range);
    if (!version || !valid(version)) throw new Error("No matching version for " + item.name + "@" + item.requested);
    lock[item.name] = { requested: item.requested, version, license: metadata.versions?.[version]?.license };
  }
  return lock;
}

export function lockedBrowserSpecifier(name: string, requested: string, lock: SandboxProject["browserPackageLock"]) {
  const entry = lock?.[name];
  return entry && entry.requested === requested ? name + "@" + entry.version : name + (requested === "latest" ? "" : "@" + requested);
}
