/** Vue SFC adapter. Compiler loads only for projects importing .vue files. */
export async function compileVueComponent(source: string, filename: string) {
  const { parse, compileScript, compileTemplate, compileStyle, rewriteDefault } = await import("@vue/compiler-sfc/dist/compiler-sfc.esm-browser.js") as typeof import("@vue/compiler-sfc");
  const id = "data-v-" + Array.from(new TextEncoder().encode(filename), byte => byte.toString(16).padStart(2, "0")).join("");
  const parsed = parse(source, { filename });
  if (parsed.errors.length) throw new Error(parsed.errors.map(String).join("\n"));
  const { descriptor } = parsed;
  if (descriptor.script?.src || descriptor.template?.src || descriptor.styles.some(style => style.src || style.module || style.lang && style.lang !== "css")) {
    throw new Error("External SFC blocks, CSS modules and style preprocessors are not supported: " + filename);
  }
  const script = descriptor.script || descriptor.scriptSetup ? compileScript(descriptor, { id, inlineTemplate: Boolean(descriptor.scriptSetup) }) : null;
  let code = script ? rewriteDefault(script.content, "__component") : "const __component = {};";
  if (descriptor.template && !descriptor.scriptSetup) {
    const template = compileTemplate({ source: descriptor.template.content, filename, id, scoped: descriptor.styles.some(style => style.scoped) });
    if (template.errors.length) throw new Error(template.errors.map(String).join("\n"));
    code += "\n" + template.code.replace("export function render", "function render") + "\n__component.render = render;";
  }
  const styles = descriptor.styles.map(style => {
    const result = compileStyle({ source: style.content, filename, id, scoped: style.scoped });
    if (result.errors.length) throw new Error(result.errors.map(String).join("\n"));
    return result.code;
  }).join("\n");
  if (descriptor.styles.some(style => style.scoped)) code += "\n__component.__scopeId = " + JSON.stringify(id) + ";";
  return { code: code + "\nexport default __component;", styles, loader: script?.lang === "ts" || script?.lang === "tsx" ? "ts" as const : "js" as const };
}
