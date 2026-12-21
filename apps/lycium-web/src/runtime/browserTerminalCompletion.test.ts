import { describe, expect, it } from "vitest";
import { completeBrowserTerminal } from "./browserFilesystemTerminal";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Test", packages: [], folders: ["src/components"], files: [
  { id: "1", name: "src/main.ts", lang: "js", content: "" },
  { id: "2", name: "src/components/App.tsx", lang: "js", content: "" },
] };

describe("project terminal completion", () => {
  it("completes commands and pipeline commands", () => {
    expect(completeBrowserTerminal("gr", "/", project)).toEqual({ prefix: "", matches: ["grep"] });
    expect(completeBrowserTerminal("cat x | he", "/", project).matches).toEqual(["head", "help"]);
  });
  it("resolves nested paths relative to the session directory", () => {
    expect(completeBrowserTerminal("cat co", "/src", project)).toEqual({ prefix: "cat ", matches: ["components/"] });
    expect(completeBrowserTerminal("cat ../src/components/A", "/src", project).matches).toEqual(["../src/components/App.tsx"]);
    expect(completeBrowserTerminal("cat ../../secret", "/", project).matches).toEqual([]);
  });
});
