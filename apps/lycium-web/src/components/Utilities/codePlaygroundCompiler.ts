import type { SandboxProject } from "./codePlaygroundHelpers";

type EsbuildBrowser = typeof import("esbuild-wasm");
let esbuildPromise: Promise<EsbuildBrowser> | undefined;

async function loadEsbuild() {
  esbuildPromise ??= import("esbuild-wasm").then(async (esbuild) => {
    const wasmURL = new URL("../../../node_modules/esbuild-wasm/esbuild.wasm", import.meta.url);
    await esbuild.initialize({ wasmURL, worker: true });
    return esbuild;
  });
  return esbuildPromise;
}

const loaders: Record<string, "ts" | "tsx" | "jsx"> = {
  ts: "ts",
  mts: "ts",
  cts: "ts",
  tsx: "tsx",
  jsx: "jsx",
};

/** Compile browser modules with TS/JSX syntax in a Web Worker backed by esbuild WASM. */
export async function compileSandboxProject(project: SandboxProject): Promise<SandboxProject> {
  const sources = project.files.filter((file) => !file.content.startsWith("data:") && loaders[file.name.split(".").at(-1)?.toLowerCase() ?? ""]);
  if (!sources.length) return project;
  const esbuild = await loadEsbuild();
  const compiled = await Promise.all(sources.map(async (file) => {
    const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
    const result = await esbuild.transform(file.content, {
      format: "esm",
      jsx: "automatic",
      loader: loaders[extension],
      sourcefile: file.name,
      sourcemap: "inline",
      target: "es2022",
      tsconfigRaw: { compilerOptions: { jsx: "react-jsx", target: "ES2022", useDefineForClassFields: true } },
    });
    return [file.id, result.code] as const;
  }));
  const outputs = new Map(compiled);
  return { ...project, files: project.files.map((file) => outputs.has(file.id) ? { ...file, content: outputs.get(file.id)! } : file) };
}
