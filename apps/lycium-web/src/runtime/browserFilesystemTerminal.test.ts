import { describe, expect, it } from "vitest";
import { browserFilesystemBackend, executeBrowserFilesystemCommand, resolveProjectPath } from "./browserFilesystemTerminal";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { TerminalSessionRecord } from "./terminalSessionService";

const project: SandboxProject = {
  id: "project-1",
  name: "Test project",
  packages: [],
  entryFile: "src/main.ts",
  folders: ["src", "assets"],
  files: [
    { id: "main", name: "src/main.ts", lang: "js", content: "export const main = true;" },
    { id: "index", name: "index.html", lang: "html", content: "<main />" },
  ],
};

function session(cwd = "/"): TerminalSessionRecord {
  return { id: "terminal-1", name: "Terminal 1", cwd, status: "idle", history: [], output: [], clearRevision: 0 };
}

function run(command: string, current = session(), source = project) {
  return executeBrowserFilesystemCommand(command, current, { project: source });
}

describe("Code Studio browser filesystem commands", () => {
  it("normalizes paths and prevents traversal above the project root", () => {
    expect(resolveProjectPath("../assets", "/src")).toBe("/assets");
    expect(() => resolveProjectPath("../../outside", "/src")).toThrow(/stay inside the project/);
    expect(() => resolveProjectPath("bad\0name")).toThrow(/invalid character/);
  });

  it("lists, changes directories, and reads project files", () => {
    expect(run("ls").output).toEqual(["\u001b[34massets/\u001b[0m", "index.html", "\u001b[34msrc/\u001b[0m"]);
    expect(run("cd src").cwd).toBe("/src");
    expect(run("cat src/main.ts").output).toEqual(["export const main = true;"]);
  });

  it("creates nested folders and files only when parent folders exist", () => {
    const made = run("mkdir -p src/generated/types");
    expect(made.project?.folders).toContain("src/generated/types");
    const touched = run("touch src/new-file.ts", session(), project);
    expect(touched.project?.files).toContainEqual(expect.objectContaining({ name: "src/new-file.ts", lang: "js", content: "" }));
    expect(() => run("mkdir src/missing/child")).toThrow(/parent directory does not exist/);
    expect(() => run("touch missing/file.ts")).toThrow(/parent directory does not exist/);
    expect(() => run("mkdir src")).toThrow(/already exists/);
  });

  it("copies and moves files while keeping the selected entry file valid", () => {
    const copied = run("cp src/main.ts assets");
    expect(copied.project?.files).toContainEqual(expect.objectContaining({ name: "assets/main.ts", content: "export const main = true;" }));
    const moved = run("mv src/main.ts assets/main.ts");
    expect(moved.project?.entryFile).toBe("assets/main.ts");
    expect(moved.project?.files.some((file) => file.name === "src/main.ts")).toBe(false);
  });

  it("removes files and folders safely, preserves a nonempty project, and repairs cwd", () => {
    const removed = run("rm src/main.ts");
    expect(removed.project?.entryFile).toBe("index.html");
    expect(() => run("rm index.html", session(), removed.project as SandboxProject)).toThrow(/keep at least one file/);
    const recursive = run("rm -r /src", session("/src"));
    expect(recursive.cwd).toBe("/");
    expect(recursive.project?.entryFile).toBe("index.html");
    expect(recursive.project?.files).toHaveLength(1);
    expect(() => run("rm /", session())).toThrow(/project root/);
  });

  it("moves and copies directory trees and runs text pipelines with redirection", () => {
    const moved = run("mv src assets");
    expect(moved.project?.entryFile).toBe("assets/src/main.ts");
    expect(moved.project?.folders).toContain("assets/src");
    const copied = run("cp src assets");
    expect(copied.project?.files.some(file => file.name === "assets/src/main.ts")).toBe(true);
    expect(run("cat src/main.ts | grep export | head -n 1").output).toEqual(["export const main = true;"]);
    const written = run("echo 'hello > world' > assets/result.txt");
    expect(written.project?.files.find(file => file.name === "assets/result.txt")?.content).toBe("hello > world\n");
    expect(() => run("echo hi > ../../outside")).toThrow();
    expect(() => run("echo hi | rm index.html")).toThrow(/Only text commands/);
  });

  it("rejects OS/process commands instead of fabricating shell behavior", () => {
    expect(() => run("npm install" )).toThrow(/not available in the browser project environment/);
    expect(browserFilesystemBackend.descriptor).toMatchObject({ execution: "project-filesystem", processExecution: false });
  });
});
