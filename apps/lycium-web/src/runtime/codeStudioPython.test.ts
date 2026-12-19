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
  it("supports package-relative imports and continues after a test import failure", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const files = [
        ["pkg/__init__.py", ""],
        ["pkg/helper.py", "value = 42"],
        ["pkg/test_relative.py", "import unittest\nfrom .helper import value\nclass Cases(unittest.TestCase):\n def test_value(self): self.assertEqual(value, 42)"],
        ["test_broken.py", "raise ValueError('broken import')"],
      ].map(([name, content]) => ({ id: name!, name: name!, content: content!, lang: "js" as const }));
      const code = buildPythonProjectCode({ ...project, files }, "*", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ name: "pkg.test_relative.Cases.test_value", passed: true }),
        expect.objectContaining({ name: "test_broken.py", passed: false, error: expect.stringContaining("broken import") }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("discovers nested test files with distinct identities", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const content = "import unittest\nclass Cases(unittest.TestCase):\n def test_ok(self): self.assertTrue(True)";
      const input = { ...project, files: ["tests/test_one.py", "other/test_two.py"].map(name => ({ id: name, name, lang: "js" as const, content })) };
      const code = buildPythonProjectCode(input, "*", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ name: "lycium_test_module_0.Cases.test_ok", passed: true }),
        expect.objectContaining({ name: "lycium_test_module_1.Cases.test_ok", passed: true }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("reports failed subtests and skips without marking their parent as passed", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const input = { ...project, files: [{ id: "test", name: "test_cases.py", lang: "js" as const,
        content: "import unittest\nclass Cases(unittest.TestCase):\n def test_sub(self):\n  with self.subTest(n=1): self.assertEqual(1, 2)\n @unittest.skip('not available')\n def test_skip(self): pass" }] };
      const code = buildPythonProjectCode(input, "test_cases.py", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ passed: false, skipped: true, error: "not available" }),
        expect.objectContaining({ passed: false, error: expect.stringContaining("AssertionError") }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
  it("reports individual unittest outcomes and durations", () => {
    const temporary = mkdtempSync(join(tmpdir(), "lycium-python-test-"));
    try {
      const input = { ...project, files: [{ id: "test", name: "test_math.py", lang: "js" as const,
        content: "import unittest\nclass MathTest(unittest.TestCase):\n def test_good(self): self.assertEqual(2+2, 4)\n def test_bad(self): self.assertEqual(2, 3)" }] };
      const code = buildPythonProjectCode(input, "test_math.py", [], true).replace('"/tmp/lycium-code-project"', JSON.stringify(join(temporary, "project")));
      const collector = new PythonResultCollector();
      collector.add(execFileSync("python3", ["-c", code], { encoding: "utf8" }));
      expect(collector.result().tests).toEqual([
        expect.objectContaining({ passed: false, error: expect.any(String) }),
        expect.objectContaining({ passed: true }),
      ]);
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  });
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
