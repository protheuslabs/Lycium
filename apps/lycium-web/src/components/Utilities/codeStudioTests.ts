import type { SandboxProject } from "./codePlaygroundHelpers";
import { compileSandboxProject, mapCompiledSourceLocation } from "./codePlaygroundCompiler";
import { projectPath } from "../../runtime/codeStudioFilesystem";
import { studioTestWorkerDocument } from "../../runtime/codeStudioTestWorker";
import { discoverStudioTests } from "../../runtime/codeStudioTestDiscovery";
import { waitForStudioTask } from "../../runtime/codeStudioAbort";
import { StudioTestProgressBuffer } from "../../runtime/codeStudioTestProgress";

export interface StudioTestResult { id?: string; name: string; passed: boolean; skipped?: boolean; durationMs?: number; error?: string; location?: { fileName: string; line: number; column: number } }
export function createStudioTestReport(projectId: string, results: StudioTestResult[], startedAt: number, finishedAt: number) {
  return { schemaVersion: 1, projectId, startedAt, finishedAt, durationMs: Math.max(0, finishedAt - startedAt),
    passed: results.filter(item => item.passed && !item.skipped).length, failed: results.filter(item => !item.passed && !item.skipped).length,
    skipped: results.filter(item => item.skipped).length,
    results: structuredClone(results) };
}
export const STUDIO_TEST_TIMEOUT_MS = 30_000;

/** Browser-only test harness. A worker inside the opaque iframe makes runaway tests terminable. */
export async function buildStudioTestFrame(project: SandboxProject, entry: string, token: string, nameFilter = ""): Promise<{ document: string; sourceMapBase64?: string }> {
  let paths = entry === "*" ? discoverStudioTests(project).map(file => file.path) : [projectPath(entry).slice(1)];
  if (nameFilter) {
    let selected: unknown;
    try { selected = JSON.parse(nameFilter); } catch { throw new Error("Invalid selected test identifier."); }
    if (!Array.isArray(selected) || selected.length !== 2 || typeof selected[0] !== "string" || !Number.isSafeInteger(selected[1]) || selected[1] < 0 || !paths.includes(selected[0])) throw new Error("Selected test is not in this run.");
    paths = [selected[0]];
  }
  if (!paths.length || paths.some(path => !/\.[cm]?[jt]sx?$/.test(path) || !project.files.some(file => file.name === path && !file.content.startsWith("data:")))) throw new Error("Select a JavaScript or TypeScript test file.");
  const harness = "__lycium_test_entry__.js";
  if (project.files.some(file => file.name === harness || file.name === "__lycium_vitest_shim__.js")) throw new Error("Reserved test entry name already exists.");
  const content = `
const cases = [];
let suite = [], suiteNames = [], suiteId = 0, file = "";
const fileCounts = new Map();
const before = [], after = [], beforeAll = [], afterAll = [];
let suiteMode = "run";
globalThis.describe = (name, run) => {
  if (typeof name !== "string" || typeof run !== "function") throw Error("Invalid suite");
  suite.push(++suiteId); suiteNames.push(name);
  try { run(); } finally { suite.pop(); suiteNames.pop(); }
};
for (const mode of ["skip", "only"]) globalThis.describe[mode] = (name, run) => {
  const previous = suiteMode;
  suiteMode = previous === "skip" ? previous : mode;
  try { globalThis.describe(name, run); } finally { suiteMode = previous; }
};
globalThis.beforeEach = run => before.push({ file, suite: [...suite], run });
globalThis.afterEach = run => after.push({ file, suite: [...suite], run });
globalThis.beforeAll = run => beforeAll.push({ file, suite: [...suite], run });
globalThis.afterAll = run => afterAll.push({ file, suite: [...suite], run });
globalThis.test = (name, run, mode = suiteMode) => { if (typeof name !== "string" || typeof run !== "function") throw Error("Invalid test"); const index = fileCounts.get(file) ?? 0; fileCounts.set(file, index + 1); cases.push({id: JSON.stringify([file, index]), name: [${entry === "*" ? "file" : '""'}, ...suiteNames, name].filter(Boolean).join(" › "), suite: [...suite], file, run, mode: suiteMode === "skip" ? "skip" : mode}); };
for (const mode of ["skip", "only"]) globalThis.test[mode] = (name, run = () => {}) => globalThis.test(name, run, mode);
const each = mode => rows => {
  if (!Array.isArray(rows) || rows.length > 1000) throw Error("Parameterized tests require at most 1,000 rows.");
  return (name, run) => {
    if (typeof name !== "string" || typeof run !== "function") throw Error("Invalid parameterized test.");
    for (const [index, row] of rows.entries()) {
      if (cases.length >= 1000) throw Error("Test suite exceeds the 1,000 case limit.");
      const args = Array.isArray(row) ? row : [row];
      let position = 0;
      const label = name.replace(/%[sdifjo%]/g, token => {
        if (token === "%%") return "%";
        return position < args.length ? String(args[position++]) : token;
      }).replace(/%#/g, String(index));
      globalThis.test(label === name && rows.length > 1 ? name + " [" + index + "]" : label, () => run(...args), mode ?? suiteMode);
    }
  };
};
globalThis.test.each = each();
globalThis.test.skip.each = each("skip");
globalThis.test.only.each = each("only");
globalThis.it = globalThis.test;
globalThis.xit = globalThis.test.skip;
globalThis.xdescribe = globalThis.describe.skip;
const assert = (condition, message = "Assertion failed") => { if (!condition) throw Error(message); };
assert.equal = (actual, expected) => { if (!Object.is(actual, expected)) throw Error("Expected " + String(expected) + ", received " + String(actual)); };
const equivalent = (a, b, seen = new WeakMap()) => {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (a instanceof Date) return Object.is(a.getTime(), b.getTime());
  if (a instanceof RegExp) return String(a) === String(b);
  if (Array.isArray(a) && a.length !== b.length) return false;
  if (seen.has(a)) return seen.get(a) === b;
  seen.set(a, b);
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.prototype.hasOwnProperty.call(b, key) && equivalent(a[key], b[key], seen));
};
const show = value => { try { return JSON.stringify(value) ?? String(value); } catch { return String(value); } };
assert.deepEqual = (actual, expected) => { if (!equivalent(actual, expected)) throw Error("Expected " + show(expected) + ", received " + show(actual)); };
assert.throws = (run, message) => {
  let thrown = false, error;
  try { run(); } catch (caught) { thrown = true; error = caught; }
  if (!thrown || message !== undefined && !String(error?.message ?? error).includes(String(message))) throw Error("Expected function to throw" + (message ? " containing " + message : ""));
};
assert.rejects = async (run, message) => {
  let thrown = false, error;
  try { await (typeof run === "function" ? run() : run); } catch (caught) { thrown = true; error = caught; }
  if (!thrown || message !== undefined && !String(error?.message ?? error).includes(String(message))) throw Error("Expected rejection" + (message ? " containing " + message : ""));
};
globalThis.assert = assert;
globalThis.expect = actual => {
  const promiseMatchers = (rejecting, negate = false) => new Proxy({}, {
    get: (_, key) => {
      if (key === "not") return promiseMatchers(rejecting, !negate);
      if (typeof key !== "string" || key === "then") return undefined;
      return async (...args) => {
        if (!actual || typeof actual.then !== "function") throw Error("Promise matcher requires a promise.");
        let value, rejected = false;
        try { value = await actual; } catch (error) { rejected = true; value = error; }
        if (rejected !== rejecting) throw Error(rejecting ? "Expected promise to reject." : "Expected promise to resolve.");
        let assertion = globalThis.expect(rejecting && key === "toThrow" ? () => { throw value; } : value);
        if (negate) assertion = assertion.not;
        if (typeof assertion[key] !== "function") throw Error("Unknown matcher: " + key);
        return assertion[key](...args);
      };
    }
  });
  const matchers = negate => {
    const check = (pass, description) => {
      if (negate ? pass : !pass) throw Error("Expected " + show(actual) + (negate ? " not " : " ") + description);
    };
    return {
      toBe: expected => check(Object.is(actual, expected), "to be " + show(expected)),
      toEqual: expected => check(equivalent(actual, expected), "to equal " + show(expected)),
      toBeTruthy: () => check(Boolean(actual), "to be truthy"),
      toBeFalsy: () => check(!actual, "to be falsy"),
      toBeNull: () => check(actual === null, "to be null"),
      toBeDefined: () => check(actual !== undefined, "to be defined"),
      toBeUndefined: () => check(actual === undefined, "to be undefined"),
      toBeNaN: () => check(Number.isNaN(actual), "to be NaN"),
      toBeLessThan: expected => check(typeof actual === "number" && actual < expected, "to be less than " + show(expected)),
      toBeGreaterThanOrEqual: expected => check(typeof actual === "number" && actual >= expected, "to be greater than or equal to " + show(expected)),
      toBeLessThanOrEqual: expected => check(typeof actual === "number" && actual <= expected, "to be less than or equal to " + show(expected)),
      toBeCloseTo: (expected, digits = 2) => {
        if (!Number.isInteger(digits) || digits < 0 || digits > 15) throw Error("Invalid precision.");
        check(typeof actual === "number" && typeof expected === "number" && (Object.is(actual, expected) || Math.abs(actual - expected) < 0.5 * 10 ** -digits), "to be close to " + show(expected));
      },
      toHaveLength: expected => check(actual != null && actual.length === expected, "to have length " + show(expected)),
      toContainEqual: expected => check(Array.isArray(actual) && actual.some(item => equivalent(item, expected)), "to contain an equal item " + show(expected)),
      toMatch: expected => {
        const pattern = expected instanceof RegExp ? new RegExp(expected.source, expected.flags) : null;
        check(typeof actual === "string" && (pattern ? pattern.test(actual) : actual.includes(String(expected))), "to match " + String(expected));
      },
      toContain: expected => check(typeof actual === "string" ? actual.includes(String(expected)) : Array.isArray(actual) && actual.some(item => Object.is(item, expected)), "to contain " + show(expected)),
      toBeGreaterThan: expected => check(typeof actual === "number" && actual > expected, "to be greater than " + show(expected)),
      toThrow: expected => {
        let thrown = false, error;
        if (typeof actual !== "function") throw Error("toThrow requires a function.");
        try { actual(); } catch (caught) { thrown = true; error = caught; }
        const matches = thrown && (expected === undefined || (expected instanceof RegExp ? expected.test(String(error?.message ?? error)) : String(error?.message ?? error).includes(String(expected))));
        check(matches, "to throw" + (expected === undefined ? "" : " " + String(expected)));
      },
      get not() { return matchers(!negate); }
    };
  };
  return { ...matchers(false), get not() { return matchers(true); },
    get resolves() { return promiseMatchers(false); }, get rejects() { return promiseMatchers(true); } };
};
const send = results => self.postMessage({ type: "lycium-studio-test", token: ${JSON.stringify(token)}, results });
try {
  ${paths.map(path => `file = ${JSON.stringify(path)}; await import(${JSON.stringify("/" + path)});`).join("\n")}
  if (cases.length > 1000) throw Error("Test suite exceeds the 1,000 case limit. Select a smaller file or suite.");
  if (${JSON.stringify(nameFilter)} && !cases.some(item => item.id === ${JSON.stringify(nameFilter)})) throw Error("Selected test no longer exists. Run the suite again.");
  if (!cases.length) throw Error("No tests were registered by the selected files.");
  const results = [];
  const focused = cases.some(item => item.mode === "only");
  const progress = () => self.postMessage({ type: "lycium-studio-test-progress", token: ${JSON.stringify(token)}, completed: results.length, total: cases.filter(item => !${JSON.stringify(nameFilter)} || item.id === ${JSON.stringify(nameFilter)}).length, latest: results.at(-1)?.name ?? "", result: results.at(-1) });
  progress();
  const startedSuites = new Map();
  const selected = cases.filter(item => !${JSON.stringify(nameFilter)} || item.id === ${JSON.stringify(nameFilter)});
  const runnable = selected.filter(item => item.mode !== "skip" && (!focused || item.mode === "only"));
  const closedHooks = new Set();
  for (const item of selected) {
    if (${JSON.stringify(nameFilter)} && item.id !== ${JSON.stringify(nameFilter)}) continue;
    if (item.mode === "skip" || focused && item.mode !== "only") {
      results.push({ id: item.id, name: item.name.slice(0, 200), passed: false, skipped: true });
      progress();
      continue;
    }
    const started = performance.now();
    const applies = hook => hook.file === item.file && hook.suite.every((part, i) => item.suite[i] === part);
    let failure, failed = false;
    const fail = error => { if (!failed) { failed = true; failure = error; } };
    try {
      for (const hook of beforeAll.filter(applies)) {
        if (!startedSuites.has(hook)) {
          const state = { failed: false, error: undefined };
          startedSuites.set(hook, state);
          try { await hook.run(); } catch (error) { state.failed = true; state.error = error; }
        }
        const state = startedSuites.get(hook);
        if (state.failed) { fail(state.error); break; }
      }
      if (!failed) { for (const hook of before.filter(applies)) await hook.run(); await item.run(); }
    }
    catch (error) { fail(error); }
    finally { for (const hook of after.filter(applies).reverse()) { try { await hook.run(); } catch (error) { fail(error); } } }
    const next = runnable[runnable.indexOf(item) + 1];
    const closing = afterAll.filter(hook => !closedHooks.has(hook) && applies(hook) &&
      (!next || next.file !== hook.file || !hook.suite.every((part, i) => next.suite[i] === part)))
      .sort((a, b) => b.suite.length - a.suite.length);
    for (const hook of closing) {
      closedHooks.add(hook);
      try { await hook.run(); } catch (error) {
        const detail = "Suite teardown: " + String(error?.stack ?? error);
        if (failed) failure = String(failure?.stack ?? failure) + " | " + detail;
        else fail(new Error(detail));
      }
    }
    results.push({ id: item.id, name: item.name.slice(0, 200), passed: !failed, durationMs: Math.round(performance.now() - started), ...(failed ? { error: String(failure?.stack ?? failure).slice(0, 8000) } : {}) });
    progress();
  }
  send(results);
} catch (error) { send([{ name: "Module loading", passed: false, error: String(error?.stack || error).slice(0, 8000) }]); }
`;
  // Test execution has its own entry, independent of the selected preview page.
  // Otherwise a static HTML preview can short-circuit compilation entirely.
  const compiled = await compileSandboxProject({ ...project, previewDocument: undefined, entryFile: harness,
    files: [...project.files.filter(file => !/\.html?$/i.test(file.name)),
      { id: "test-harness", name: harness, lang: "js", content },
      { id: "test-vitest-shim", name: "__lycium_vitest_shim__.js", lang: "js",
        content: "export const { describe, test, it, xit, xdescribe, expect, beforeEach, afterEach, beforeAll, afterAll } = globalThis;" }] });
  const external = compiled.buildGraph?.inputs.flatMap(input => input.imports.filter(item => item.external).map(item => item.path)) ?? [];
  if (external.length) throw new Error("Tests run without network access. External browser packages cannot be loaded in the test worker: " + [...new Set(external)].join(", "));
  const bundle = compiled.files.find(file => file.name === harness)?.content;
  if (!bundle) throw new Error("Could not compile test entry.");
  return { document: studioTestWorkerDocument(bundle, token), sourceMapBase64: compiled.sourceMapBase64 };
}

export type StudioTestProgress = { completed: number; total: number; latest: string };
export async function runStudioTests(project: SandboxProject, entry: string, signal?: AbortSignal, nameFilter = "", onProgress?: (progress: StudioTestProgress) => void): Promise<StudioTestResult[]> {
  // Each file gets a fresh sandbox and module registry. A timeout or compile
  // failure in one file must not prevent the remaining files from running.
  if (entry === "*" && !nameFilter) {
    const files = discoverStudioTests(project);
    if (!files.length) throw new Error("No test files found.");
    const results: StudioTestResult[] = [];
    for (const file of files) {
      signal?.throwIfAborted();
      const completed = results.length;
      try {
        const items = await runStudioTests(project, file.path, signal, "", progress => {
          onProgress?.({ ...progress, completed: completed + progress.completed,
            total: completed + progress.total, latest: file.path + " · " + progress.latest });
        });
        results.push(...items.map(item => ({ ...item, name: file.path + " › " + item.name })));
      } catch (error) {
        if (signal?.aborted) throw error;
        results.push({ name: file.path + " › File execution", passed: false,
          error: error instanceof Error ? error.message : "Test file failed." });
      }
    }
    return results;
  }
  const token = crypto.randomUUID();
  signal?.throwIfAborted();
  const doc = await waitForStudioTask(buildStudioTestFrame(project, entry, token, nameFilter), signal);
  if (signal?.aborted) throw new Error("Tests cancelled.");
  return new Promise((resolve, reject) => {
    const partial = new StudioTestProgressBuffer();
    const mapResult = (result: StudioTestResult): StudioTestResult => {
      const match = result.error?.match(/lycium-test-bundle\.js:(\d+):(\d+)/);
      const location = match && mapCompiledSourceLocation(doc.sourceMapBase64, Number(match[1]), Number(match[2]));
      return location ? { ...result, location } : result;
    };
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
      if (event.source === frame.contentWindow && event.origin === "null" && event.data?.type === "lycium-studio-test-progress" && event.data.token === token) {
        const { completed, total, latest } = event.data;
        if (Number.isInteger(completed) && Number.isInteger(total) && completed > 0 && completed <= total && total <= 1000) partial.accept(event.data.result);
        if (Number.isInteger(completed) && Number.isInteger(total) && completed >= 0 && completed <= total && total <= 1000 && typeof latest === "string") onProgress?.({ completed, total, latest: latest.slice(0, 200) });
        return;
      }
      if (event.source !== frame.contentWindow || event.origin !== "null" || event.data?.type !== "lycium-studio-test" || event.data.token !== token) return;
      if (!Array.isArray(event.data.results) || event.data.results.length > 1000) return;
      const results = event.data.results.filter((item: StudioTestResult) => item && typeof item.name === "string" && typeof item.passed === "boolean" && (item.error === undefined || typeof item.error === "string"));
      const mapped = results.map(mapResult);
      cleanup(); resolve(mapped);
    };
    const timer = window.setTimeout(() => {
      cleanup();
      const results = partial.timeout(mapResult);
      if (results.length) resolve(results);
      else reject(new Error("Tests exceeded the time limit."));
    }, STUDIO_TEST_TIMEOUT_MS);
    window.addEventListener("message", listener);
    signal?.addEventListener("abort", abort, { once: true });
    frame.srcdoc = doc.document;
    document.body.appendChild(frame);
  });
}
