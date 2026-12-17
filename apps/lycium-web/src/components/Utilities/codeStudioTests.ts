import type { SandboxProject } from "./codePlaygroundHelpers";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { projectPath } from "../../runtime/codeStudioFilesystem";

export interface StudioTestResult { name: string; passed: boolean; error?: string }
export const STUDIO_TEST_TIMEOUT_MS = 30_000;

/** Browser-only test harness for local modules. Runs exclusively inside an opaque-origin iframe. */
export async function buildStudioTestFrame(project: SandboxProject, entry: string, token: string): Promise<string> {
  const path = projectPath(entry).slice(1);
  if (!/\.[cm]?[jt]sx?$/.test(path) || !project.files.some(file => file.name === path && !file.content.startsWith("data:"))) throw new Error("Select a JavaScript or TypeScript test file.");
  const harness = "__lycium_test_entry__.js";
  if (project.files.some(file => file.name === harness)) throw new Error("Reserved test entry name already exists.");
  const content = `
const cases = [];
globalThis.test = (name, run) => { if (typeof name !== "string" || typeof run !== "function") throw Error("Invalid test"); cases.push({name, run}); };
const assert = (condition, message = "Assertion failed") => { if (!condition) throw Error(message); };
assert.equal = (actual, expected) => { if (!Object.is(actual, expected)) throw Error("Expected " + String(expected) + ", received " + String(actual)); };
globalThis.assert = assert;
const send = results => parent.postMessage({ type: "lycium-studio-test", token: ${JSON.stringify(token)}, results }, "*");
try {
  await import(${JSON.stringify("/" + path)});
  const results = [];
  for (const item of cases.slice(0, 1000)) {
    try { await item.run(); results.push({ name: item.name.slice(0, 200), passed: true }); }
    catch (error) { results.push({ name: item.name.slice(0, 200), passed: false, error: String(error?.stack || error).slice(0, 8000) }); }
  }
  send(results);
} catch (error) { send([{ name: "Module loading", passed: false, error: String(error?.stack || error).slice(0, 8000) }]); }
`;
  const compiled = await compileSandboxProject({ ...project, packages: [], entryFile: harness,
    files: [...project.files.filter(file => !/\.html?$/i.test(file.name) && file.name !== "package.json"),
      { id: "test-harness", name: harness, lang: "js", content }] });
  const bundle = compiled.files.find(file => file.name === harness)?.content;
  if (!bundle) throw new Error("Could not compile test entry.");
  const bytes = new TextEncoder().encode(bundle);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const data = btoa(binary);
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"></head><body><script type="module" src="data:text/javascript;base64,${data}"></script></body></html>`;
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
      cleanup(); resolve(results);
    };
    const timer = window.setTimeout(() => { cleanup(); reject(new Error("Tests exceeded the time limit.")); }, STUDIO_TEST_TIMEOUT_MS);
    window.addEventListener("message", listener);
    signal?.addEventListener("abort", abort, { once: true });
    frame.srcdoc = doc;
    document.body.appendChild(frame);
  });
}
