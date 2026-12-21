import lex from "pug-lexer";
import parse from "pug-parser";
import generate from "pug-code-gen";

// This worker has no project filesystem or user credentials. Includes and inheritance
// require a filesystem resolver, which the browser playground intentionally lacks.
self.onmessage = (event: MessageEvent<string>) => {
  try {
    const source = event.data;
    const ast = parse(lex(source), { src: source });
    const pending: unknown[] = [ast];
    while (pending.length) {
      const value = pending.pop();
      if (!value || typeof value !== "object") continue;
      const node = value as Record<string, unknown>;
      if (node.type === "RawInclude" || node.type === "Include" || node.type === "Extends") {
        throw new Error("Pug includes and inheritance require a filesystem and are unavailable in the playground.");
      }
      pending.push(...Object.values(node));
    }
    const js = generate(ast, { compileDebug: false, inlineRuntimeFunctions: true });
    // Never execute generated template JavaScript in the application's origin.
    self.postMessage({ js });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
