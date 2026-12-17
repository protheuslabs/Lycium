import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { applyPythonArtifacts, buildPythonProjectCode, PythonResultCollector } from "./codeStudioPython";

const project: SandboxProject = { id: "p", name: "Science", packages: [], files: [
  { id: "main", name: "main.py", lang: "js", content: "from helper import square\nprint(square(4))\nopen('out.txt','w').write(str(square(4)))" },
  { id: "helper", name: "helper.py", lang: "js", content: "def square(n): return n*n" },
] };
describe("Python project adapter", () => {
  it("executes a multifile project and retrieves a generated artifact", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const code = buildPythonProjectCode(project, "main.py").replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const output = execFileSync("python3", ["-c", code], { encoding: "utf8" });
      const collector = new PythonResultCollector(); collector.add(output);
      const result = collector.result();
      expect(result.stdout).toBe("16\n");
      expect(result.error).toBeNull();
      expect(result.artifacts.map(item => item.path)).toEqual(["out.txt"]);
      expect(applyPythonArtifacts(project, project, result.artifacts).files.find(file => file.name === "out.txt")?.content).toBe("16");
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("rejects invalid entries, packages and stale artifact overwrites", () => {
    expect(() => buildPythonProjectCode(project, "../main.py")).toThrow();
    expect(() => buildPythonProjectCode(project, "main.py", ["unknown"])).toThrow();
    const changed = { ...project, files: project.files.map(file => file.name === "main.py" ? { ...file, content: "changed" } : file) };
    expect(() => applyPythonArtifacts(changed, project, [{ path: "main.py", base64: "YQ==" }])).toThrow(/changed/);
    expect(() => applyPythonArtifacts(project, project, [{ path: "../bad", base64: "YQ==" }])).toThrow();
  });
});
