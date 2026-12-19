import type { SandboxProject } from "./codePlaygroundHelpers";
import { compileSandboxProject, mapCompiledSourceLocation } from "./codePlaygroundCompiler";
import { projectPath } from "../../runtime/codeStudioFilesystem";

export interface StudioTestResult { name: string; passed: boolean; durationMs?: number; error?: string; location?: { fileName: string; line: number; column: number } }
export const STUDIO_TEST_TIMEOUT_MS = 30_000;

/** Browser-only test harness. A worker inside the opaque iframe makes runaway tests terminable. */
export async function buildStudioTestFrame(project: SandboxProject, entry: string, token: string): Promise<{ document: string; sourceMapBase64?: string }> {
  const paths = entry === "*" ? project.files.filter(file => /(?:\.test|\.spec)\.[cm]?[jt]sx?$/.test(file.name)).map(file => file.name).sort() : [projectPath(entry).slice(1)];
  if (!paths.length || paths.some(path => !/\.[cm]?[jt]sx?$/.test(path) || !project.files.some(file => file.name === path && !file.content.startsWith("data:")))) throw new Error("Select a JavaScript or TypeScript test file.");
  const harness = "__lycium_test_entry__.js";
  if (project.files.some(file => file.name === harness)) throw new Error("Reserved test entry name already exists.");
  const content = `
const cases = [];
let suite = [], file = "";
const before = [], after = [];
globalThis.describe = (name, run) => { suite.push(name); try { run(); } finally { suite.pop(); } };
globalThis.beforeEach = run => before.push({ file, suite: [...suite], run });
globalThis.afterEach = run => after.push({ file, suite: [...suite], run });
globalThis.test = (name, run) => { if (typeof name !== "string" || typeof run !== "function") throw Error("Invalid test"); cases.push({name: [file, ...suite, name].filter(Boolean).join(" › "), suite: [...suite], file, run}); };
const assert = (condition, message = "Assertion failed") => { if (!condition) throw Error(message); };
assert.equal = (actual, expected) => { if (!Object.is(actual, expected)) throw Error("Expected " + String(expected) + ", received " + String(actual)); };
globalThis.assert = assert;
const send = results => self.postMessage({ type: "lycium-studio-test", token: ${JSON.stringify(token)}, results });
try {
  ${paths.map(path => `file = ${JSON.stringify(path)}; await import(${JSON.stringify("/" + path)});`).join("\n")}
  const results = [];
  for (const item of cases.slice(0, 1000)) {
    const started = performance.now();
    const applies = hook => hook.file === item.file && hook.suite.every((part, i) => item.suite[i] === part);
    let failure;
    try { for (const hook of before.filter(applies)) await hook.run(); await item.run(); }
    catch (error) { failure = error; }
    finally { for (const hook of after.filter(applies).reverse()) { try { await hook.run(); } catch (error) { failure ||= error; } } }
    results.push({ name: item.name.slice(0, 200), passed: !failure, durationMs: Math.round(performance.now() - started), ...(failure ? { error: String(failure?.stack || failure).slice(0, 8000) } : {}) });
  }
  send(results);
} catch (error) { send([{ name: "Module loading", passed: false, error: String(error?.stack || error).slice(0, 8000) }]); }
`;
  const compiled = await compileSandboxProject({ ...project, packages: [], entryFile: harness,
    files: [...project.files.filter(file => !/\.html?$/i.test(file.name) && file.name !== "package.json"),
      { id: "test-harness", name: harness, lang: "js", content }] });
  const bundle = compiled.files.find(file => file.name === harness)?.content;
  if (!bundle) throw new Error("Could not compile test entry.");
  const bytes = new TextEncoder().encode(bundle + "\n//# sourceURL=lycium-test-bundle.js");
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const data = btoa(binary);
  // The bootstrap is trusted; user code runs in a disposable module worker.
  // CSP prevents network access from the worker and the opaque iframe cannot
  // access the parent application's DOM or storage.
  const bootstrap = `try {
    const worker = new Worker("data:text/javascript;base64,${data}", {type: "module"});
    worker.onmessage = event => { parent.postMessage(event.data, "*"); worker.terminate(); };
    worker.onerror = event => { parent.postMessage({type: "lycium-studio-test", token: ${JSON.stringify(token)}, results: [{name: "Worker execution", passed: false, error: event.message || "Test worker failed."}]}, "*"); worker.terminate(); };
  } catch (error) {
    parent.postMessage({type: "lycium-studio-test", token: ${JSON.stringify(token)}, results: [{name: "Worker initialization", passed: false, error: String(error)}]}, "*");
  }`;
  return { document: `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' data:; worker-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"></head><body><script>${bootstrap}</script></body></html>`, sourceMapBase64: compiled.sourceMapBase64 };
}

export async function runStudioTests(project: SandboxProject, entry: string, signal?: AbortSignal): Promise<StudioTestResult[]> {
  const token = crypto.randomUUID();
  const doc = await buildStudioTestFrame(project, entry, token);
  if (signal?.aborted) throw new Error("Tests cancelled.");
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.title = "Isolated test execution";
    frame.hidden = true;
    frame.setAttribute("sandbox", "allow-scripts");
    const cleanup = () => {
      clearTimeout(timer);
      window.removeEventListener("message", listener);
      signal?.removeEventListener("abort", abort);
      frame.remove();
    };
    const abort = () => { cleanup(); reject(new Error("Tests cancelled.")); };
    const listener = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== "null" || event.data?.type !== "lycium-studio-test" || event.data.token !== token) return;
      if (!Array.isArray(event.data.results) || event.data.results.length > 1000) return;
      const results = event.data.results.filter((item: StudioTestResult) => item && typeof item.name === "string" && typeof item.passed === "boolean" && (item.error === undefined || typeof item.error === "string"));
      const mapped = results.map((result: StudioTestResult) => {
        const match = result.error?.match(/lycium-test-bundle\.js:(\d+):(\d+)/);
        const location = match && mapCompiledSourceLocation(doc.sourceMapBase64, Number(match[1]), Number(match[2]));
        return location ? { ...result, location } : result;
      });
      cleanup(); resolve(mapped);
    };
    const timer = window.setTimeout(() => { cleanup(); reject(new Error("Tests exceeded the time limit.")); }, STUDIO_TEST_TIMEOUT_MS);
    window.addEventListener("message", listener);
    signal?.addEventListener("abort", abort, { once: true });
    frame.srcdoc = doc.document;
    document.body.appendChild(frame);
  });
}
