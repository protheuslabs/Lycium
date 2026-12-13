import type { NotebookOutput } from "./notebookModel";

export const PYODIDE_VERSION = "314.0.8";
export const PYODIDE_BASE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
export const NOTEBOOK_EXECUTION_TIMEOUT_MS = 30_000;
export const NOTEBOOK_MAX_STREAM_CHARS = 100_000;
export const NOTEBOOK_MAX_RESULT_BYTES = 10 * 1024 * 1024;

export type NotebookKernelStatus = "idle" | "starting" | "loading-packages" | "ready" | "busy" | "restarting" | "error";
export type NotebookKernelMessage =
  | { sessionId: string; type: "status"; status: NotebookKernelStatus; detail?: string; requestId?: string }
  | { sessionId: string; type: "stream"; requestId: string; name: "stdout" | "stderr"; text: string }
  | { sessionId: string; type: "result"; requestId: string; output: NotebookOutput[] }
  | { sessionId: string; type: "file-result"; fileName: string; error?: string; requestId?: string };

export function isNotebookKernelMessage(value: unknown, sessionId: string): value is NotebookKernelMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;
  if (message.sessionId !== sessionId) return false;
  const validRequestId = typeof message.requestId === "string" && message.requestId.length <= 160;
  if (message.type === "status") return ["idle", "starting", "loading-packages", "ready", "busy", "restarting", "error"].includes(String(message.status)) && (message.detail === undefined || (typeof message.detail === "string" && message.detail.length <= 1000)) && (message.requestId === undefined || validRequestId);
  if (message.type === "stream") return validRequestId && (message.name === "stdout" || message.name === "stderr") && typeof message.text === "string" && message.text.length <= NOTEBOOK_MAX_STREAM_CHARS;
  if (message.type === "result" && validRequestId && Array.isArray(message.output)) {
    try { return new TextEncoder().encode(JSON.stringify(message.output)).byteLength <= NOTEBOOK_MAX_RESULT_BYTES; }
    catch { return false; }
  }
  if (message.type === "file-result") return typeof message.fileName === "string" && message.fileName.length <= 120 && (message.error === undefined || (typeof message.error === "string" && message.error.length <= 1000)) && (message.requestId === undefined || validRequestId);
  return false;
}

const PYTHON_HELPERS = String.raw`
import ast as __lycium_ast
import base64 as __lycium_base64
import io as __lycium_io
import json as __lycium_json
import reprlib as __lycium_reprlib
import sys as __lycium_sys
import traceback as __lycium_traceback

def __lycium_run(source):
    try:
        tree = __lycium_ast.parse(source, filename="<notebook-cell>", mode="exec")
        if tree.body and isinstance(tree.body[-1], __lycium_ast.Expr):
            tree.body[-1] = __lycium_ast.Assign(
                targets=[__lycium_ast.Name(id="__lycium_last_value", ctx=__lycium_ast.Store())],
                value=tree.body[-1].value,
            )
            __lycium_ast.fix_missing_locations(tree)
        else:
            globals().pop("__lycium_last_value", None)
        exec(compile(tree, "<notebook-cell>", "exec"), globals(), globals())
        value = globals().pop("__lycium_last_value", None)
        output = []
        if value is not None:
            pandas = __lycium_sys.modules.get("pandas")
            if pandas is not None and isinstance(value, pandas.DataFrame):
                output.append({"output_type": "execute_result", "execution_count": None, "metadata": {}, "data": {
                    "text/plain": __lycium_reprlib.Repr().repr(value)[:20000],
                    "text/html": value.head(100).to_html(max_rows=100, max_cols=30, escape=True),
                    "application/vnd.lycium.dataframe+json": value.head(100).to_json(orient="split", date_format="iso"),
                }})
            elif pandas is not None and isinstance(value, pandas.Series):
                output.append({"output_type": "execute_result", "execution_count": None, "metadata": {}, "data": {
                    "text/plain": __lycium_reprlib.Repr().repr(value)[:20000],
                    "text/html": value.head(100).to_frame().to_html(max_rows=100, max_cols=30, escape=True),
                    "application/vnd.lycium.dataframe+json": value.head(100).to_frame().to_json(orient="split", date_format="iso"),
                }})
            else:
                sympy = __lycium_sys.modules.get("sympy")
                if sympy is not None and isinstance(value, sympy.Basic):
                    output.append({"output_type": "execute_result", "execution_count": None, "metadata": {}, "data": {"text/plain": str(value), "text/latex": "$$" + sympy.latex(value) + "$$"}})
                elif isinstance(value, (dict, list, tuple)):
                    try:
                        output.append({"output_type": "execute_result", "execution_count": None, "metadata": {}, "data": {"application/json": __lycium_json.loads(__lycium_json.dumps(value, default=str)), "text/plain": __lycium_reprlib.Repr().repr(value)[:20000]}})
                    except Exception:
                        output.append({"output_type": "execute_result", "execution_count": None, "metadata": {}, "data": {"text/plain": __lycium_reprlib.Repr().repr(value)[:20000]}})
                else:
                    output.append({"output_type": "execute_result", "execution_count": None, "metadata": {}, "data": {"text/plain": __lycium_reprlib.Repr().repr(value)[:20000]}})
        return __lycium_json.dumps({"output": output}, default=str)
    except BaseException as error:
        return __lycium_json.dumps({"error": {
            "ename": type(error).__name__,
            "evalue": str(error)[:4000],
            "traceback": __lycium_traceback.format_exc().splitlines()[-80:],
        }})

def __lycium_capture_figures():
    pyplot = __lycium_sys.modules.get("matplotlib.pyplot")
    if pyplot is None:
        return __lycium_json.dumps([])
    figures = []
    for number in list(pyplot.get_fignums()):
        figure = pyplot.figure(number)
        buffer = __lycium_io.BytesIO()
        figure.savefig(buffer, format="png", dpi=120, bbox_inches="tight")
        if buffer.tell() <= 6000000:
            figures.append(__lycium_base64.b64encode(buffer.getvalue()).decode("ascii"))
        pyplot.close(figure)
    return __lycium_json.dumps(figures)
`;

function safeSessionId(value: string): string {
  if (!/^[a-zA-Z0-9-]{16,100}$/.test(value)) throw new Error("Invalid notebook kernel session identifier.");
  return value;
}

const WORKER_TEMPLATE = String.raw`(() => {
  "use strict";
  const baseUrl = __BASE_URL__;
  const pythonHelpers = __PYTHON_HELPERS__;
  let pyodide = null;
  let pyodidePromise = null;
  let activeRequestId = null;
  let currentFiles = [];
  const jsScope = Object.create(null);
  const send = message => postMessage(message);
  const status = (value, detail, requestId) => send({ type: "status", status: value, detail: String(detail || "").slice(0, 1000), requestId });
  const loadPyodideRuntime = async () => {
    if (pyodide) return pyodide;
    if (pyodidePromise) return pyodidePromise;
    pyodidePromise = new Promise((resolve, reject) => {
      try {
        importScripts(baseUrl + "pyodide.js");
        globalThis.loadPyodide({ indexURL: baseUrl }).then(async runtime => {
          runtime.setStdout({ batched: text => { if (activeRequestId) send({ type: "stream", requestId: activeRequestId, name: "stdout", text: String(text).slice(0, 100000) }); } });
          runtime.setStderr({ batched: text => { if (activeRequestId) send({ type: "stream", requestId: activeRequestId, name: "stderr", text: String(text).slice(0, 100000) }); } });
          await runtime.runPythonAsync(pythonHelpers);
          pyodide = runtime;
          resolve(runtime);
        }).catch(reject);
      } catch (error) { reject(error); }
    }).catch(error => { pyodidePromise = null; throw error; });
    return pyodidePromise;
  };
  const writeFiles = async files => {
    currentFiles = Array.isArray(files) ? files : currentFiles;
    if (!pyodide) return;
    try { pyodide.FS.rmTree("/home/pyodide/data"); } catch {}
    pyodide.FS.mkdirTree("/home/pyodide/data");
    let totalBytes = 0;
    const fileNames = new Set();
    for (const file of currentFiles.slice(0, 100)) {
      if (!file || typeof file.name !== "string" || !(file.bytes instanceof ArrayBuffer) || file.bytes.byteLength > 25000000) continue;
      let name = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 120);
      while (name.startsWith(".")) name = name.slice(1);
      if (!name) continue;
      if (fileNames.has(name)) { send({ type: "file-result", fileName: name, error: "Two project files resolve to the same safe runtime name." }); continue; }
      fileNames.add(name);
      if (totalBytes + file.bytes.byteLength > 100000000) { send({ type: "file-result", fileName: name, error: "The 100 MB project data-file limit was reached." }); continue; }
      totalBytes += file.bytes.byteLength;
      try { pyodide.FS.writeFile("/home/pyodide/data/" + name, new Uint8Array(file.bytes)); }
      catch (error) { send({ type: "file-result", fileName: name, error: String(error).slice(0, 500) }); }
    }
  };
  const runPython = async (requestId, code) => {
    if (activeRequestId) { send({ type: "result", requestId, output: [{ output_type: "error", ename: "KernelBusyError", evalue: "Wait for the active cell to finish.", traceback: [] }] }); return; }
    activeRequestId = requestId;
    status(pyodide ? "busy" : "starting", pyodide ? "Running Python in a dedicated worker" : "Downloading the Python runtime for the first run", requestId);
    try {
      const runtime = await loadPyodideRuntime();
      if (currentFiles.length) await writeFiles(currentFiles);
      await runtime.runPythonAsync("import os as __lycium_os; __lycium_os.environ.setdefault('MPLBACKEND', 'Agg')");
      status("loading-packages", "Loading packages used by this cell", requestId);
      await runtime.loadPackagesFromImports(code);
      status("busy", "Executing Python in a dedicated worker", requestId);
      const resultText = await runtime.runPythonAsync("__lycium_run(" + JSON.stringify(code) + ")");
      const result = JSON.parse(String(resultText));
      const figureText = await runtime.runPythonAsync("__lycium_capture_figures()");
      const figures = JSON.parse(String(figureText));
      const output = Array.isArray(result.output) ? result.output : [];
      if (Array.isArray(figures)) for (const figure of figures) output.push({ output_type: "display_data", metadata: {}, data: { "image/png": figure } });
      if (result.error) output.push({ output_type: "error", ...result.error });
      if (new TextEncoder().encode(JSON.stringify(output)).byteLength > 10000000) {
        send({ type: "result", requestId, output: [{ output_type: "error", ename: "OutputLimitError", evalue: "This cell's output exceeded the 10 MB display limit.", traceback: [] }] });
      } else send({ type: "result", requestId, output });
    } catch (error) {
      send({ type: "result", requestId, output: [{ output_type: "error", ename: "KernelError", evalue: String(error && error.message || error).slice(0, 4000), traceback: [] }] });
    } finally { activeRequestId = null; status("ready", "Python kernel ready", requestId); }
  };
  const runJavaScript = async (requestId, code) => {
    if (activeRequestId) { send({ type: "result", requestId, output: [{ output_type: "error", ename: "KernelBusyError", evalue: "Wait for the active cell to finish.", traceback: [] }] }); return; }
    activeRequestId = requestId;
    status("busy", "Executing JavaScript in a dedicated worker", requestId);
    const print = (...values) => send({ type: "stream", requestId, name: "stdout", text: values.map(value => typeof value === "string" ? value : JSON.stringify(value)).join(" ") + "\n" });
    jsScope.print = print;
    jsScope.console = { log: print, info: print, warn: (...values) => send({ type: "stream", requestId, name: "stderr", text: values.map(String).join(" ") + "\n" }), error: (...values) => send({ type: "stream", requestId, name: "stderr", text: values.map(String).join(" ") + "\n" }) };
    const transformed = code.replace(/(^|\n)(\s*)(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g, "$1$2__scope.$3 =");
    try {
      const execute = new Function("__scope", "with (__scope) { return (async () => {\n" + transformed + "\n})() }");
      const value = await execute(jsScope);
      const output = value === undefined ? [] : [{ output_type: "execute_result", execution_count: null, metadata: {}, data: { "text/plain": typeof value === "string" ? value : JSON.stringify(value, null, 2) } }];
      send({ type: "result", requestId, output });
    } catch (error) {
      send({ type: "result", requestId, output: [{ output_type: "error", ename: error && error.name || "Error", evalue: String(error && error.message || error).slice(0, 4000), traceback: [] }] });
    } finally { activeRequestId = null; status("ready", "JavaScript kernel ready", requestId); }
  };
  onmessage = event => {
    const message = event.data;
    if (!message || typeof message.type !== "string") return;
    if (message.type === "initialize") {
      currentFiles = Array.isArray(message.files) ? message.files : [];
      status("starting", "Starting isolated notebook worker");
      status("idle", "Python runtime loads on first execution");
      return;
    }
    if (message.type === "files" && Array.isArray(message.files) && typeof message.requestId === "string") {
      currentFiles = message.files;
      writeFiles(currentFiles).then(() => send({ type: "file-result", fileName: "__project_files_ready__", requestId: message.requestId })).catch(error => send({ type: "file-result", fileName: "__project_files_ready__", error: String(error).slice(0, 1000), requestId: message.requestId }));
      return;
    }
    if (message.type === "run" && typeof message.requestId === "string" && typeof message.code === "string" && message.code.length <= 500000) {
      if (message.language === "javascript") void runJavaScript(message.requestId, message.code);
      else void runPython(message.requestId, message.code);
      return;
    }
    if (message.type === "package" && typeof message.packageName === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(message.packageName)) {
      status("loading-packages", "Downloading package " + message.packageName, message.requestId);
      void loadPyodideRuntime().then(runtime => runtime.loadPackage(message.packageName)).then(() => status("ready", "Package loaded: " + message.packageName, message.requestId)).catch(error => status("error", "Could not load package: " + String(error).slice(0, 300), message.requestId));
    }
  };
})();`;

export function buildNotebookKernelWorkerSource(): string {
  return WORKER_TEMPLATE
    .replace("__BASE_URL__", JSON.stringify(PYODIDE_BASE_URL))
    .replace("__PYTHON_HELPERS__", JSON.stringify(PYTHON_HELPERS));
}

const FRAME_TEMPLATE = String.raw`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; worker-src blob:; connect-src https://cdn.jsdelivr.net; img-src data: blob:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'"><title>Notebook execution sandbox</title></head><body><script>
(() => {
  "use strict";
  const sessionId = __SESSION_ID__;
  const workerSource = __WORKER_SOURCE__;
  const send = message => parent.postMessage({ sessionId, ...message }, "*");
  let currentFiles = [];
  let activeRequestId = null;
  let worker;
  try {
    const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
    worker = new Worker(workerUrl);
    worker.addEventListener("message", event => {
      const message = event.data;
      if (!message || typeof message.type !== "string") return;
      if (message.type === "result" && message.requestId === activeRequestId) activeRequestId = null;
      send(message);
    });
    worker.addEventListener("error", event => {
      event.preventDefault();
      send({ type: "status", status: "error", detail: "The isolated notebook worker stopped unexpectedly." });
      if (activeRequestId) {
        send({ type: "result", requestId: activeRequestId, output: [{ output_type: "error", ename: "KernelWorkerError", evalue: "The isolated worker stopped. Restart the kernel before running another cell.", traceback: [] }] });
        activeRequestId = null;
      }
    });
    const originalPostMessage = worker.postMessage.bind(worker);
    let initialized = false;
    worker.addEventListener("message", () => {
      if (!initialized) {
        initialized = true;
        URL.revokeObjectURL(workerUrl);
      }
    }, { once: true });
    window.addEventListener("message", event => {
      if (event.source !== parent || !event.data || event.data.sessionId !== sessionId || typeof event.data.type !== "string") return;
      const message = event.data;
      if (message.type === "initialize") {
        currentFiles = Array.isArray(message.files) ? message.files : [];
        originalPostMessage({ type: "initialize", files: [] });
      } else if (message.type === "files" && Array.isArray(message.files) && typeof message.requestId === "string") {
        currentFiles = message.files;
        const copies = currentFiles.map(file => ({ name: file.name, bytes: file.bytes.slice(0) }));
        originalPostMessage({ ...message, files: copies }, copies.map(file => file.bytes));
      } else if (message.type === "run" && typeof message.requestId === "string" && typeof message.code === "string" && message.code.length <= 500000) {
        activeRequestId = message.requestId;
        originalPostMessage(message);
      } else if (message.type === "package" && typeof message.packageName === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(message.packageName)) {
        originalPostMessage(message);
      }
    });
  } catch (error) {
    send({ type: "status", status: "error", detail: "Could not start the isolated notebook worker: " + String(error).slice(0, 500) });
  }
})();
</script></body></html>`;

export function buildNotebookSandboxSrcDoc(sessionId: string): string {
  return FRAME_TEMPLATE
    .replace("__SESSION_ID__", JSON.stringify(safeSessionId(sessionId)))
    .replace("__WORKER_SOURCE__", JSON.stringify(buildNotebookKernelWorkerSource()));
}
