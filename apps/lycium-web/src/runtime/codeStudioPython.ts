import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { createProjectDirectory, projectPath, writeProjectText } from "./codeStudioFilesystem";

export const PYTHON_SCIENCE_PACKAGES = ["numpy", "pandas", "scipy", "matplotlib", "sympy"] as const;
export const PYTHON_RESULT_MARKER = "__LYCIUM_PROJECT__";
export interface PythonArtifact { path: string; base64: string }
export interface PythonProjectResult { stdout: string; stderr: string; error: string | null; artifacts: PythonArtifact[]; tests?: { name: string; passed: boolean; skipped?: boolean; durationMs: number; error?: string }[] }

/** Builds a project entry point for the existing isolated Notebook Pyodide kernel. */
export function buildPythonProjectCode(project: SandboxProject, entry: string, packages: readonly string[] = [], testMode = false): string {
  const allTests = testMode && entry === "*";
  const path = allTests ? "*" : projectPath(entry).slice(1);
  if (allTests ? !project.files.some(file => /(?:^|\/)test[^/]*\.py$/.test(file.name) && !file.content.startsWith("data:")) : !path.endsWith(".py") || !project.files.some(file => file.name === path && !file.content.startsWith("data:"))) throw new Error("Select an existing Python entry file.");
  if (packages.some(name => !(PYTHON_SCIENCE_PACKAGES as readonly string[]).includes(name))) throw new Error("Unsupported Python package.");
  if (project.files.length > 100) throw new Error("Python projects support up to 100 files.");
  const files = project.files.map(file => {
    const name = projectPath(file.name).slice(1);
    if (!name) throw new Error("Invalid project file.");
    const match = file.content.match(/^data:[^,]*;base64,([A-Za-z0-9+/=]*)$/);
    if (file.content.startsWith("data:") && !match) throw new Error("Unsupported binary encoding.");
    return { name, data: match ? match[1] : file.content, binary: Boolean(match) };
  });
  const payload = JSON.stringify(JSON.stringify({ entry: path, files }));
  const code = `${packages.map(name => "import " + name).join("\n")}
def __lycium_project_run():
    import os, sys, json, base64, io, contextlib, traceback, runpy, shutil
    payload = json.loads(${payload})
    root = os.path.realpath("/tmp/lycium-code-project")
    if os.path.exists(root): shutil.rmtree(root)
    os.makedirs(root)
    original = {}
    for item in payload["files"]:
        name = item["name"]
        data = base64.b64decode(item["data"]) if item["binary"] else item["data"].encode("utf-8")
        target = os.path.join(root, name)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "wb") as f: f.write(data)
        original[name] = data
    class BoundedText(io.StringIO):
        def write(self, text):
            remaining = max(0, 64000 - self.tell())
            super().write(text[:remaining])
            return len(text)
    out, err, failure = BoundedText(), BoundedText(), None
    oldcwd = os.getcwd()
    os.chdir(root)
    sys.path.insert(0, root)
    try:
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            tests = []
            if ${testMode ? "True" : "False"}:
                import unittest, time
                class Result(unittest.TestResult):
                    def startTest(self, test):
                        super().startTest(test)
                        self.started = time.perf_counter()
                        self.problems = []
                        self.skips = []
                        self._active = True
                    def addFailure(self, test, err):
                        super().addFailure(test, err)
                        self.problems.append(self._exc_info_to_string(err, test))
                    def addError(self, test, err):
                        super().addError(test, err)
                        message = self._exc_info_to_string(err, test)
                        if getattr(self, "_active", False): self.problems.append(message)
                        else: tests.append({"name": test.id(), "passed": False, "durationMs": 0, "error": message[-8000:]})
                    def addSubTest(self, test, subtest, err):
                        super().addSubTest(test, subtest, err)
                        if err is not None: self.problems.append(self._exc_info_to_string(err, subtest))
                    def addSkip(self, test, reason):
                        super().addSkip(test, reason)
                        if getattr(self, "_active", False): self.skips.append(reason)
                        else: tests.append({"name": test.id(), "passed": False, "skipped": True, "durationMs": 0, "error": reason})
                    def addExpectedFailure(self, test, err):
                        super().addExpectedFailure(test, err)
                        self.problems.append("Expected failure: " + self._exc_info_to_string(err, test))
                    def addUnexpectedSuccess(self, test):
                        super().addUnexpectedSuccess(test)
                        self.problems.append("Unexpected success")
                    def stopTest(self, test):
                        self._active = False
                        tests.append({"name": test.id(), "passed": not self.problems and not self.skips, "skipped": bool(self.skips and not self.problems), "durationMs": round((time.perf_counter() - self.started) * 1000), **({"error": "\\n".join(self.problems + self.skips)[-8000:]} if self.problems or self.skips else {})})
                        super().stopTest(test)
                import importlib, importlib.util
                entries = sorted(item["name"] for item in payload["files"] if not item["binary"] and item["name"].split("/")[-1].startswith("test") and item["name"].endswith(".py")) if payload["entry"] == "*" else [payload["entry"]]
                result = Result()
                for index, entry in enumerate(entries):
                    parts = entry[:-3].split("/")
                    packaged = all(os.path.isfile(os.path.join(root, *parts[:i], "__init__.py")) for i in range(1, len(parts)))
                    local_dir = os.path.dirname(os.path.join(root, entry))
                    sys.path.insert(0, local_dir)
                    try:
                        if packaged and len(parts) > 1:
                            module = importlib.import_module(".".join(parts))
                        else:
                            module_name = "lycium_test_module_" + str(index)
                            spec = importlib.util.spec_from_file_location(module_name, os.path.join(root, entry))
                            module = importlib.util.module_from_spec(spec)
                            sys.modules[module_name] = module
                            spec.loader.exec_module(module)
                        unittest.defaultTestLoader.loadTestsFromModule(module).run(result)
                    except Exception:
                        tests.append({"name": entry, "passed": False, "durationMs": 0, "error": traceback.format_exc()[-8000:]})
                    finally:
                        sys.path.remove(local_dir)
            else:
                runpy.run_path(os.path.join(root, payload["entry"]), run_name="__main__")
    except BaseException:
        failure = traceback.format_exc()[-16000:]
    finally:
        os.chdir(oldcwd)
        if root in sys.path: sys.path.remove(root)
        for module_name, module in list(sys.modules.items()):
            module_file = getattr(module, "__file__", None)
            if isinstance(module_file, str) and os.path.realpath(module_file).startswith(root + "/"):
                sys.modules.pop(module_name, None)
    artifacts, total = [], 0
    for directory, dirs, names in os.walk(root, followlinks=False):
        dirs.sort()
        for name in sorted(names):
            filename = os.path.join(directory, name)
            if not os.path.realpath(filename).startswith(root + "/") or os.path.islink(filename): continue
            relative = os.path.relpath(filename, root)
            if "__pycache__" in relative.split("/"): continue
            if os.path.getsize(filename) > 262144: continue
            with open(filename, "rb") as f: data = f.read(262145)
            if original.get(relative) == data: continue
            if total + len(data) > 262144 or len(artifacts) >= 100: continue
            total += len(data)
            artifacts.append({"path": relative, "base64": base64.b64encode(data).decode("ascii")})
    result = {"stdout": out.getvalue(), "stderr": err.getvalue(), "error": failure, "artifacts": artifacts, "tests": tests}
    encoded = base64.b64encode(json.dumps(result).encode()).decode("ascii")
    chunks = [encoded[i:i+8000] for i in range(0, len(encoded), 8000)]
    for i, chunk in enumerate(chunks):
        print("__LYCIUM_PROJECT__" + str(i) + ":" + str(len(chunks)) + ":" + chunk)
__lycium_project_run()
`;
  if (code.length > 490000) throw new Error("Python project exceeds the kernel input limit.");
  return code;
}

export class PythonResultCollector {
  private chunks = new Map<number, string>();
  private total = 0;
  add(text: string): void {
    for (const line of text.split("\n")) {
      const match = line.match(/^__LYCIUM_PROJECT__(\d+):(\d+):([A-Za-z0-9+/=]+)$/);
      if (!match) continue;
      const index = Number(match[1]), total = Number(match[2]);
      if (total > 100 || index >= total || (this.total && total !== this.total)) continue;
      this.total = total; this.chunks.set(index, match[3]);
    }
  }
  result(): PythonProjectResult {
    if (!this.total || this.chunks.size !== this.total) throw new Error("Python did not return a complete project result.");
    const encoded = Array.from({ length: this.total }, (_, index) => this.chunks.get(index) ?? "").join("");
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    const result = JSON.parse(new TextDecoder().decode(bytes)) as PythonProjectResult;
    if (typeof result.stdout !== "string" || typeof result.stderr !== "string" || !Array.isArray(result.artifacts)) throw new Error("Invalid Python result.");
    result.artifacts = result.artifacts.filter(item => typeof item.path === "string" && typeof item.base64 === "string" && item.base64.length <= 350000 && projectPath(item.path).slice(1) === item.path);
    return result;
  }
}

export function applyPythonArtifacts(project: SandboxProject, original: SandboxProject, artifacts: readonly PythonArtifact[]): SandboxProject {
  let next = project;
  for (const artifact of artifacts) {
    const name = projectPath(artifact.path).slice(1);
    if (!name || name !== artifact.path || !/^[A-Za-z0-9+/]*={0,2}$/.test(artifact.base64)) throw new Error("Invalid artifact.");
    const before = original.files.find(file => file.name === name);
    const current = project.files.find(file => file.name === name);
    if (before?.content !== current?.content) throw new Error("File changed since execution: " + name);
    const parent = name.split("/").slice(0, -1).join("/");
    if (parent) next = createProjectDirectory(next, parent, true);
    const bytes = Uint8Array.from(atob(artifact.base64), character => character.charCodeAt(0));
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (text.includes("\0")) throw new Error("Binary data");
      next = writeProjectText(next, name, text);
    } catch (error) {
      if (error instanceof Error && error.message.includes("binary asset")) throw error;
      const existing = next.files.find(file => file.name === name);
      const file = { id: existing?.id ?? crypto.randomUUID(), name, lang: "js" as const, content: "data:application/octet-stream;base64," + artifact.base64 };
      next = { ...next, files: existing ? next.files.map(item => item.id === existing.id ? file : item) : [...next.files, file] };
    }
  }
  return next;
}
