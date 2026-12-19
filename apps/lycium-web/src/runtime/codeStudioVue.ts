/** Vue SFC adapter. Compiler loads only for projects importing .vue files. */
export async function compileVueComponent(source: string, filename: string, resolveBlock?: (path: string) => string | undefined) {
  const { parse, compileScript, compileTemplate, compileStyle, rewriteDefault } = await import("@vue/compiler-sfc/dist/compiler-sfc.esm-browser.js") as typeof import("@vue/compiler-sfc");
  const id = "data-v-" + Array.from(new TextEncoder().encode(filename), byte => byte.toString(16).padStart(2, "0")).join("");
  const parsed = parse(source, { filename });
  if (parsed.errors.length) throw new Error(parsed.errors.map(String).join("\n"));
  const { descriptor } = parsed;
  if (descriptor.script?.src && !/^\.\.?\//.test(descriptor.script.src) || descriptor.styles.some(style => style.module || style.lang && style.lang !== "css")) {
    throw new Error("Remote scripts, CSS modules and style preprocessors are not supported: " + filename);
  }
  const blockContent = (block: { src?: string; content: string }) => {
    if (!block.src) return block.content;
    const content = resolveBlock?.(block.src);
    if (content === undefined) throw new Error("External SFC block not found in project: " + block.src + " in " + filename);
    return content;
  };
  if (descriptor.template?.src) descriptor.template.content = blockContent(descriptor.template);
  const script = descriptor.script?.src ? null : descriptor.script || descriptor.scriptSetup ? compileScript(descriptor, { id, inlineTemplate: Boolean(descriptor.scriptSetup) }) : null;
  let code = descriptor.script?.src ? "import __component from " + JSON.stringify(descriptor.script.src) + ";" : script ? rewriteDefault(script.content, "__component") : "const __component = {};";
  if (descriptor.template && !descriptor.scriptSetup) {
    const template = compileTemplate({ source: blockContent(descriptor.template), filename, id, scoped: descriptor.styles.some(style => style.scoped) });
    if (template.errors.length) throw new Error(template.errors.map(String).join("\n"));
    code += "\n" + template.code.replace("export function render", "function render") + "\n__component.render = render;";
  }
  const styles = descriptor.styles.map(style => {
    const result = compileStyle({ source: blockContent(style), filename, id, scoped: style.scoped });
    if (result.errors.length) throw new Error(result.errors.map(String).join("\n"));
    return result.code;
  }).join("\n");
  if (descriptor.styles.some(style => style.scoped)) code += "\n__component.__scopeId = " + JSON.stringify(id) + ";";
  return { code: code + "\nexport default __component;", styles, loader: script?.lang === "ts" || script?.lang === "tsx" ? "ts" as const : "js" as const };
}
