/** Vue SFC adapter. Compiler loads only for projects importing .vue files. */
export async function compileVueComponent(source: string, filename: string, resolveBlock?: (path: string) => string | undefined) {
  const { parse, compileScript, compileTemplate, compileStyle, rewriteDefault } = await import("@vue/compiler-sfc/dist/compiler-sfc.esm-browser.js") as typeof import("@vue/compiler-sfc");
  const id = "data-v-" + Array.from(new TextEncoder().encode(filename), byte => byte.toString(16).padStart(2, "0")).join("");
  const parsed = parse(source, { filename });
  if (parsed.errors.length) throw new Error(parsed.errors.map(String).join("\n"));
  const { descriptor } = parsed;
  if (descriptor.script?.src && !/^\.\.?\//.test(descriptor.script.src) || descriptor.styles.some(style => style.lang && !["css", "scss", "sass"].includes(style.lang))) {
    throw new Error("Remote scripts and unsupported style preprocessors are not supported: " + filename);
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
  const modules: { specifier: string; name: string; css: string }[] = [];
  const styles = (await Promise.all(descriptor.styles.map(async (style, index) => {
    let source = blockContent(style);
    if (style.lang === "scss" || style.lang === "sass") {
      if (/@(?:import|use|forward)\s+["'](?!sass:)/i.test(source)) throw new Error("External Sass imports are unavailable in browser builds: " + filename);
      const sass = await import("sass");
      source = sass.compileString(source, { syntax: style.lang === "sass" ? "indented" : "scss" }).css;
    }
    const result = compileStyle({ source, filename, id, scoped: style.scoped });
    if (result.errors.length) throw new Error(result.errors.map(String).join("\n"));
    if (style.module) {
      const specifier = "lycium-vue-style:" + encodeURIComponent(filename) + ":" + index;
      modules.push({ specifier, name: typeof style.module === "string" ? style.module : "$style", css: result.code });
      return "";
    }
    return result.code;
  }))).join("\n");
  modules.forEach((module, index) => {
    code = "import __style" + index + " from " + JSON.stringify(module.specifier) + ";\n" + code;
    code += "\n(__component.__cssModules ||= {})[" + JSON.stringify(module.name) + "] = __style" + index + ";";
  });
  if (descriptor.styles.some(style => style.scoped)) code += "\n__component.__scopeId = " + JSON.stringify(id) + ";";
  return { code: code + "\nexport default __component;", styles, modules, loader: script?.lang === "ts" || script?.lang === "tsx" ? "ts" as const : "js" as const };
}
