import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { satisfies, validRange } from "semver";
export interface StudioDependencyReport {
  packages: { name: string; requested: string; source: "project" | "package.json"; resolution: "cdn" | "unsupported"; lockedVersion?: string }[];
  errors: string[];
  transitive?: { parent: string; name: string; requested: string; kind: "dependency" | "peer"; status: "declared" | "missing" | "conflict" }[];
}
export function inspectStudioDependencies(project: SandboxProject): StudioDependencyReport {
  const entries = new Map<string, { requested: string; source: "project" | "package.json" }>();
  const errors: string[] = [];
  for (const specifier of project.packages) {
    const match = specifier.match(/^(@[^/]+\/[^@]+|[^@/]+)(?:@(.+))?$/);
    if (match) entries.set(match[1], { requested: match[2] ?? "latest", source: "project" });
    else errors.push("Invalid package declaration: " + specifier);
  }
  const manifest = project.files.find(file => file.name === "package.json");
  if (manifest) {
    try {
      const parsed = JSON.parse(manifest.content) as { dependencies?: Record<string, unknown>; devDependencies?: Record<string, unknown> };
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      for (const [name, version] of Object.entries({ ...parsed.dependencies, ...parsed.devDependencies })) {
        if (typeof version !== "string") { errors.push("Invalid version for " + name); continue; }
        entries.set(name, { requested: version, source: "package.json" });
      }
    } catch { errors.push("package.json is not valid JSON."); }
  }
  const transitive: NonNullable<StudioDependencyReport["transitive"]> = [];
  for (const [parent, locked] of Object.entries(project.browserPackageLock ?? {})) {
    if (entries.get(parent)?.requested !== locked.requested) continue;
    for (const [kind, dependencies] of [["dependency", locked.dependencies], ["peer", locked.peerDependencies]] as const) {
      for (const [name, requested] of Object.entries(dependencies ?? {})) {
        const direct = project.browserPackageLock?.[name];
        const active = direct && entries.get(name)?.requested === direct.requested ? direct : undefined;
        const status = !active ? "missing" : validRange(requested) && satisfies(active.version, requested, { includePrerelease: true }) ? "declared" : "conflict";
        transitive.push({ parent, name, requested, kind, status });
        if (kind === "peer" && status !== "declared") errors.push("Peer dependency " + name + "@" + requested + " required by " + parent + " (" + status + ").");
      }
    }
  }
  return { errors, transitive, packages: [...entries].sort(([a],[b]) => a.localeCompare(b)).map(([name, value]) => {
    const supported = /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) && !/^(?:file:|workspace:|https?:|git|link:)/i.test(value.requested);
    if (!supported) errors.push("Unsupported browser dependency: " + name);
    const lock = project.browserPackageLock?.[name];
    return { name, ...value, resolution: supported ? "cdn" : "unsupported",
      ...(lock?.requested === value.requested ? { lockedVersion: lock.version } : {}) };
  }) };
}
