/** Compile Svelte components for the existing browser module pipeline. */
export async function compileSvelteComponent(source: string, filename: string) {
  const { compile } = await import("svelte/compiler");
  const result = compile(source, { filename, generate: "client", css: "injected", dev: false });
  return { code: result.js.code, warnings: result.warnings.map(warning => warning.message) };
}
