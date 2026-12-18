type FormatterPlugin = import("prettier").Plugin;

const formatters: Record<string, { parser: string; plugins: () => Promise<FormatterPlugin[]> }> = {
  html: { parser: "html", plugins: async () => [await import("prettier/plugins/html")] },
  htm: { parser: "html", plugins: async () => [await import("prettier/plugins/html")] },
  css: { parser: "css", plugins: async () => [await import("prettier/plugins/postcss")] },
  less: { parser: "less", plugins: async () => [await import("prettier/plugins/postcss")] },
  scss: { parser: "scss", plugins: async () => [await import("prettier/plugins/postcss")] },
  json: { parser: "json", plugins: async () => [await import("prettier/plugins/babel")] },
  md: { parser: "markdown", plugins: async () => [await import("prettier/plugins/markdown")] },
  markdown: { parser: "markdown", plugins: async () => [await import("prettier/plugins/markdown")] },
  yaml: { parser: "yaml", plugins: async () => [await import("prettier/plugins/yaml")] },
  yml: { parser: "yaml", plugins: async () => [await import("prettier/plugins/yaml")] },
  js: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  jsx: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  mjs: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  cjs: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  ts: { parser: "typescript", plugins: async () => [await import("prettier/plugins/typescript"), await import("prettier/plugins/estree")] },
  tsx: { parser: "typescript", plugins: async () => [await import("prettier/plugins/typescript"), await import("prettier/plugins/estree")] },
};

export async function formatCode(source: string, fileName: string, cursorOffset: number) {
  const extension = fileName.split(".").at(-1)?.toLowerCase() ?? "";
  const formatter = formatters[extension];
  if (!formatter) throw new Error(`Formatting is not supported for .${extension || "(no extension)"} files.`);
  const [{ formatWithCursor }, plugins] = await Promise.all([
    import("prettier/standalone"),
    formatter.plugins(),
  ]);
  return formatWithCursor(source, {
    cursorOffset,
    filepath: fileName,
    parser: formatter.parser,
    plugins,
    singleQuote: true,
    tabWidth: 2,
  });
}
