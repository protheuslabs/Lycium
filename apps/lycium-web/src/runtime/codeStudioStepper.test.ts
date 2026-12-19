import { describe, expect, it } from "vitest";
import Interpreter from "./vendor/js-interpreter-6.0.2.cjs";
import { StudioStepper, type InterpreterConstructor } from "./codeStudioStepper";

const create = () => new StudioStepper(Interpreter as InterpreterConstructor);
describe("isolated JavaScript stepping", () => {
  it("pauses at a breakpoint and inspects actual variables", () => {
    const debuggerInstance = create();
    const result = debuggerInstance.run({ command: "start", source: "var count = 2;\ncount += 3;\nconsole.log(count);", breakpoints: [2] });
    expect(result).toMatchObject({ state: "paused", line: 2, scope: { count: "2" } });
    const next = debuggerInstance.run({ command: "over" });
    expect(next).toMatchObject({ state: "paused", line: 3, scope: { count: "5" } });
    expect(debuggerInstance.run({ command: "continue" })).toMatchObject({ state: "finished", output: ["5"] });
  });
  it("honors a conditional breakpoint", () => {
    const result = create().run({ command: "start", source: "var count = 0;\nwhile (count < 4) {\n count++;\n}\nconsole.log(count);", breakpoints: [3], condition: "count >= 2" });
    expect(result).toMatchObject({ state: "paused", line: 3, scope: { count: "2" } });
  });
  it("reports syntax errors and bounds runaway execution", () => {
    expect(create().run({ command: "start", source: "var = ;" }).state).toBe("error");
    const runaway = create();
    expect(runaway.run({ command: "start", source: "while (true) {}" }).state).toBe("paused");
    expect(runaway.run({ command: "continue" }).state).toBe("limit");
  });
});
