import compilerSource from "stylus-lang-bundle/dist/stylus-renderer.min.js?stylus-raw";

type StylusGlobal = new (source: string) => { render(): string };
const scope = self as unknown as { StylusRenderer?: StylusGlobal; importScripts: (...urls: string[]) => void; onmessage: (event: MessageEvent<string>) => void; postMessage: (value: unknown) => void };

scope.onmessage = event => {
  try {
    const source = event.data;
    if (!source.trim()) { scope.postMessage({ type: "stylus-result", css: "" }); return; }
    if (/@(?:import|require|use)\b/i.test(source) || /\b(?:json|image-size|embedurl)\s*\(/i.test(source)) {
      throw new Error("Filesystem imports and file functions are unavailable in the browser playground.");
    }
    if (!scope.StylusRenderer) {
      scope.StylusRenderer = new Function(`${compilerSource}\nreturn StylusRenderer;`)() as StylusGlobal;
    }
    if (!scope.StylusRenderer) throw new Error("Stylus compiler did not initialize.");
    const css = new scope.StylusRenderer(source).render();
    if (css == null) { scope.postMessage({ type: "stylus-result", css: "" }); return; }
    if (typeof css !== "string") throw new Error(`Stylus returned ${typeof css} instead of CSS.`);
    scope.postMessage({ type: "stylus-result", css });
  } catch (error) {
    scope.postMessage({ type: "stylus-result", error: error instanceof Error ? error.message || error.name : String(error) });
  }
};
