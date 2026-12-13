export const CODE_STUDIO_CAPABILITIES = {
  runtime: "Isolated browser iframe (sandbox: scripts only)",
  languages: {
    browserRuntime: ["HTML", "CSS", "JavaScript modules"],
    transformed: ["TypeScript", "JSX", "TSX"],
    editorOnly: ["JSON", "Markdown", "YAML"],
  },
  frameworks: ["React starter (package modules load from esm.sh)"],
  compilation: "esbuild WebAssembly transforms TS/JSX files; packages resolve from esm.sh",
  projectIntelligence: "TypeScript language service checks types and resolves symbols across project files; external package types are represented as any because npm packages are not installed in this browser runtime",
  browserApis: ["DOM", "Canvas", "Fetch (subject to browser CORS)", "local preview storage is isolated"],
  agentInterface: "window.lyciumCodeStudio exposes projects/files, reviewed change proposals, preview execution, DOM inspection, console logs, network records, and versioned lecture-demo publication",
  limitations: ["No Node.js runtime or npm scripts", "No npm install or project graph bundling", "No same-origin access to Lycium pages or storage", "Preview source is capped at 2 MiB; sessions stop after 30 minutes or 10 minutes hidden"],
  security: "Opaque-origin sandboxed iframe with scripts enabled; no top navigation, forms, popups, downloads, or same-origin privileges",
} as const;

export const MAX_PREVIEW_SOURCE_BYTES = 2 * 1024 * 1024;
export const MAX_PREVIEW_SESSION_MS = 30 * 60 * 1000;
/** Backward-compatible name used by existing Slideshow artifacts. */
export const MAX_PREVIEW_RUNTIME_MS = MAX_PREVIEW_SESSION_MS;
