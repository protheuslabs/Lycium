import { browserPathForRoute } from "../../utils/courseRouting";
/** Optional browser CSS processing, shared by preview and portable export. */
export type CssProcessing = {
  reset: "none" | "normalize" | "reset";
  prefixes: boolean;
  order: "reset-first" | "reset-last";
  nesting?: boolean;
};
export const DEFAULT_CSS_PROCESSING: CssProcessing = { reset: "none", prefixes: false, order: "reset-first" };
const RESET = "*,*::before,*::after{box-sizing:border-box}html,body{margin:0}button,input,textarea,select{font:inherit}";

let lightningReady: Promise<typeof import("lightningcss-wasm")> | undefined;
function loadLightning() {
  lightningReady ??= import("lightningcss-wasm").then(async lightning => {
    if (typeof window !== "undefined") await lightning.default(browserPathForRoute("/code-studio/lightningcss.wasm"));
    return lightning;
  }).catch(error => { lightningReady = undefined; throw error; });
  return lightningReady;
}

export async function processPlaygroundCss(source: string, options: CssProcessing, filename: string) {
  let reset = "";
  if (options.reset === "reset") reset = RESET;
  if (options.reset === "normalize") reset = (await import("./normalizeCssSource")).normalizeCssSource;
  let css = (options.order === "reset-last" ? [source, reset] : [reset, source]).filter(Boolean).join("\n");
  if (options.nesting) {
    try {
      const [{ default: postcss }, { default: nested }] = await Promise.all([import("postcss"), import("postcss-nested")]);
      css = (await postcss([nested()]).process(css, { from: filename, map: false })).css;
    } catch (error) {
      throw new Error(`${filename}: ${error instanceof Error ? error.message : "PostCSS processing failed"}`);
    }
  }
  if (!options.prefixes) return css;
  const lightning = await loadLightning();
  try {
    const result = lightning.transform({
      filename, code: new TextEncoder().encode(css),
      targets: { chrome: 109 << 16, firefox: 115 << 16, safari: (16 << 16) | (4 << 8) },
    });
    return new TextDecoder().decode(result.code);
  } catch (error) {
    const diagnostic = error as { message?: string; loc?: { line?: number; column?: number } };
    const location = diagnostic.loc?.line ? `:${diagnostic.loc.line}:${diagnostic.loc.column ?? 1}` : "";
    throw new Error(`${filename}${location}: ${diagnostic.message ?? "CSS processing failed"}`);
  }
}
