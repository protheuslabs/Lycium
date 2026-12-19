import type { SandboxProject } from "./codePlaygroundHelpers";
/** Strip JSONC comments and trailing commas without changing quoted strings. */
function parseConfigJson(text: string): unknown {
  const tokens = text.replace(/"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, token => token.startsWith('"') ? token : " ");
  return JSON.parse(tokens.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g, token => token === "," ? "" : token));
}

function configPath(from: string, path: string): string {
  if (path.startsWith("/") || /[\\\\\0]/.test(path)) throw new Error("tsconfig path must stay inside the project.");
  const parts = from.split("/").filter(Boolean);
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw new Error("tsconfig path must stay inside the project.");
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}

/** Resolve only project-local JSON configurations, retaining option origins. */
function readStudioConfig(
  files: { name: string; content: string }[], name: string, seen = new Set<string>()
): Record<string, unknown> {
  if (seen.has(name) || seen.size >= 16) throw new Error("Circular or excessive tsconfig inheritance.");
  const file = files.find(item => item.name === name);
  if (!file) throw new Error("Missing local tsconfig: " + name);
  seen.add(name);
  let config: { compilerOptions?: Record<string, unknown>; extends?: unknown };
  try { config = parseConfigJson(file.content) as typeof config; }
  catch { throw new Error("tsconfig.json must contain valid JSON or JSON with comments."); }
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("tsconfig must be an object.");
  const options = config.compilerOptions ?? {};
  if (typeof options !== "object" || Array.isArray(options)) throw new Error("tsconfig compilerOptions must be an object.");
  const directory = name.split("/").slice(0, -1).join("/");
  let inherited: Record<string, unknown> = {};
  if (config.extends !== undefined) {
    const parents = Array.isArray(config.extends) ? config.extends : [config.extends];
    if (!parents.length) throw new Error("Invalid tsconfig extends.");
    for (const parent of parents) {
      if (typeof parent !== "string" || !parent.startsWith(".")) throw new Error("Only project-local tsconfig extends is supported.");
      const path = configPath(directory, parent);
      const resolved = files.some(item => item.name === path) ? path : path + ".json";
      inherited = { ...inherited, ...readStudioConfig(files, resolved, new Set(seen)) };
    }
  }
  const local = { ...options };
  if (typeof local.baseUrl === "string") local.baseUrl = configPath(directory, local.baseUrl) || ".";
  // Paths without a baseUrl are relative to the config declaring them.
  if (local.paths !== undefined && local.baseUrl === undefined && inherited.baseUrl === undefined && directory) {
    local.baseUrl = directory;
  }
  return { ...inherited, ...local };
}

/** Supported browser-build options only; never execute project configuration. */
export function studioBuildConfig(project: { files: Pick<SandboxProject["files"][number], "name" | "content">[] }) {
  const file = project.files.find(item => item.name === "tsconfig.json");
  const defaults: Record<string, unknown> = { jsx: "react-jsx", target: "ES2022", useDefineForClassFields: true };
  if (!file) return { compilerOptions: defaults, aliases: [] as [string, string[]][], baseUrl: "", hasBaseUrl: false };
  const options = readStudioConfig(project.files, "tsconfig.json");
  if (options.paths !== undefined && (!options.paths || typeof options.paths !== "object" || Array.isArray(options.paths))) {
    throw new Error("tsconfig paths must be an object of path arrays.");
  }
  for (const [key, value] of Object.entries(options.paths ?? {})) {
    if (!key || (key.match(/\*/g)?.length ?? 0) > 1 || !Array.isArray(value) || !value.length || value.some(target => typeof target !== "string" || (target.match(/\*/g)?.length ?? 0) > 1)) {
      throw new Error("Invalid tsconfig path mapping: " + key);
    }
  }
  const allowed = ["jsx", "jsxFactory", "jsxFragmentFactory", "jsxImportSource", "useDefineForClassFields", "experimentalDecorators", "verbatimModuleSyntax", "target", "strict", "noImplicitAny", "noUncheckedIndexedAccess",
    "strictNullChecks", "strictFunctionTypes", "strictBindCallApply", "strictPropertyInitialization", "noImplicitThis", "alwaysStrict",
    "noUnusedLocals", "noUnusedParameters", "noImplicitReturns", "noFallthroughCasesInSwitch", "exactOptionalPropertyTypes"];
  const compilerOptions = { ...defaults, ...Object.fromEntries(allowed.filter(key => options[key] !== undefined).map(key => [key, options[key]])) };
  const baseUrl = typeof options.baseUrl === "string" ? options.baseUrl.replace(/^\.\//, "").replace(/\/$/, "").replace(/^\.$/, "") : "";
  const aliases = options.paths && typeof options.paths === "object" ? Object.entries(options.paths).flatMap(([key, value]): [string, string[]][] =>
    Array.isArray(value) && value.every(item => typeof item === "string") && (key.match(/\*/g)?.length ?? 0) <= 1 ? [[key, value]] : []) : [];
  return { compilerOptions, aliases, baseUrl, hasBaseUrl: typeof options.baseUrl === "string" };
}

export function studioAliasPaths(specifier: string, config: ReturnType<typeof studioBuildConfig>) {
  const paths: string[] = [];
  for (const [pattern, targets] of config.aliases) {
    const [prefix, suffix] = pattern.split("*");
    if (suffix === undefined ? specifier !== prefix : !specifier.startsWith(prefix!) || !specifier.endsWith(suffix) || specifier.length < prefix!.length + suffix.length) continue;
    const match = suffix === undefined ? "" : specifier.slice(prefix!.length, suffix ? -suffix.length : undefined);
    for (const target of targets) {
      try {
        const path = configPath(config.baseUrl, target.replace("*", match));
        if (path) paths.push(path);
      } catch { /* Ignore mappings that escape the project. */ }
    }
  }
  if (!specifier.startsWith("/") && !specifier.split("/").includes("..")) {
    const basePath = config.baseUrl.replace(/^\.\//, "");
    if (config.hasBaseUrl && !basePath.startsWith("/") && !basePath.split("/").includes("..")) paths.push(basePath ? basePath + "/" + specifier : specifier);
  }
  return paths;
}
