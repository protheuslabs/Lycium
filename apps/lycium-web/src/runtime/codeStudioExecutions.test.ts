import { describe, expect, it } from "vitest";
import { CodeStudioExecutionHistory } from "./codeStudioExecutions";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
const project: SandboxProject = { id: "p", name: "Test", files: [], packages: [], entryFile: "main.ts" };
describe("preview execution history", () => {
  it("records lifecycle, supersession, bounded output and failure", () => {
    const history = new CodeStudioExecutionHistory(1000, 2000, () => 42);
    const first = history.start(project);
    history.transition(first, "ready");
    history.transition(first, "running");
    for (let i = 0; i < 110; i++) history.append({ level: "log", text: String(i), time: "now" });
    const second = history.start(project);
    history.transition(first, "failed", "stale");
    history.transition(second, "failed", "compile error");
    expect(history.list()[0]).toMatchObject({ state: "failed", error: "compile error", endedAt: 42 });
    expect(history.list()[1]).toMatchObject({ state: "stopped", reason: "superseded" });
    expect(history.list()[1].output).toHaveLength(100);
    const copy = history.list(); copy[0].state = "running";
    expect(history.list()[0].state).toBe("failed");
  });
});
