import type { SandboxProject } from "./codePlaygroundHelpers";
/** Strip JSONC comments and trailing commas without changing quoted strings. */
function parseConfigJson(text: string): unknown {
  const tokens = text.replace(/"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, token => token.startsWith('"') ? token : " ");
  return JSON.parse(tokens.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g, token => token === "," ? "" : token));
}

/** Supported browser-build options only; never execute project configuration. */
export function studioBuildConfig(project: { files: Pick<SandboxProject["files"][number], "name" | "content">[] }) {
  const file = project.files.find(item => item.name === "tsconfig.json");
  const defaults: Record<string, unknown> = { jsx: "react-jsx", target: "ES2022", useDefineForClassFields: true };
  if (!file) return { compilerOptions: defaults, aliases: [] as [string, string[]][], baseUrl: "", hasBaseUrl: false };
  let config: { compilerOptions?: Record<string, unknown>; extends?: unknown };
  try { config = parseConfigJson(file.content) as typeof config; }
  catch { throw new Error("tsconfig.json must contain valid JSON or JSON with comments."); }
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("tsconfig must be an object.");
  if (config.extends !== undefined) throw new Error("tsconfig extends is not supported in browser builds.");
  const options = config.compilerOptions ?? {};
  if (typeof options !== "object" || Array.isArray(options)) throw new Error("tsconfig compilerOptions must be an object.");
  if (options.paths !== undefined && (!options.paths || typeof options.paths !== "object" || Array.isArray(options.paths))) {
    throw new Error("tsconfig paths must be an object of path arrays.");
  }
  for (const [key, value] of Object.entries(options.paths ?? {})) {
    if (!key || (key.match(/\*/g)?.length ?? 0) > 1 || !Array.isArray(value) || !value.length || value.some(target => typeof target !== "string" || (target.match(/\*/g)?.length ?? 0) > 1)) {
      throw new Error("Invalid tsconfig path mapping: " + key);
    }
  }
  const allowed = ["jsx", "jsxFactory", "jsxFragmentFactory", "jsxImportSource", "useDefineForClassFields", "experimentalDecorators", "verbatimModuleSyntax", "target", "strict", "noImplicitAny", "noUncheckedIndexedAccess"];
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
      const path = [config.baseUrl, target.replace("*", match)].filter(Boolean).join("/").replace(/^\.\//, "");
      if (!path.startsWith("/") && !path.split("/").includes("..")) paths.push(path);
    }
  }
  if (!specifier.startsWith("/") && !specifier.split("/").includes("..")) {
    const basePath = config.baseUrl.replace(/^\.\//, "");
    if (config.hasBaseUrl && !basePath.startsWith("/") && !basePath.split("/").includes("..")) paths.push(basePath ? basePath + "/" + specifier : specifier);
  }
  return paths;
}
