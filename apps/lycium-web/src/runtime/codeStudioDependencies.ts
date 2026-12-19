import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
export interface StudioDependencyReport {
  packages: { name: string; requested: string; source: "project" | "package.json"; resolution: "cdn" | "unsupported"; lockedVersion?: string }[];
  errors: string[];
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
  return { errors, packages: [...entries].sort(([a],[b]) => a.localeCompare(b)).map(([name, value]) => {
    const supported = /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) && !/^(?:file:|workspace:|https?:|git|link:)/i.test(value.requested);
    if (!supported) errors.push("Unsupported browser dependency: " + name);
    const lock = project.browserPackageLock?.[name];
    return { name, ...value, resolution: supported ? "cdn" : "unsupported",
      ...(lock?.requested === value.requested ? { lockedVersion: lock.version } : {}) };
  }) };
}
