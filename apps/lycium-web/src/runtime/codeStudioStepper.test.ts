import { describe, expect, it } from "vitest";
import Interpreter from "./vendor/js-interpreter-6.0.2.cjs";
import { StudioStepper, type InterpreterConstructor } from "./codeStudioStepper";

const create = () => new StudioStepper(Interpreter as InterpreterConstructor);
describe("isolated JavaScript stepping", () => {
  it("hits the first statement before executing it and advances on resume", () => {
    const debuggerInstance = create();
    expect(debuggerInstance.run({ command: "start", source: "var count = 1;\ncount++;\nconsole.log(count);", breakpoints: [1] }))
      .toMatchObject({ state: "paused", line: 1, output: [] });
    expect(debuggerInstance.run({ command: "over" })).toMatchObject({ state: "paused", line: 2, scope: { count: "1" } });
    expect(debuggerInstance.run({ command: "continue" })).toMatchObject({ state: "finished", output: ["2"] });
  });
  it("refreshes watches at each pause without evaluating expressions", () => {
    const debuggerInstance = create();
    const watches = ["count", "count++", "(count + 2) * 3"];
    expect(debuggerInstance.run({ command: "start", source: "var count = 2;\ncount += 3;\nconsole.log(count);", breakpoints: [2], watches }))
      .toMatchObject({ state: "paused", watches: { count: "2", "count++": "Unsupported expression", "(count + 2) * 3": "12" } });
    expect(debuggerInstance.run({ command: "over", watches })).toMatchObject({ state: "paused", watches: { count: "5", "(count + 2) * 3": "21" } });
    expect(debuggerInstance.run({ command: "continue" })).toMatchObject({ state: "finished", output: ["5"] });
  });
  it("maps multi-file breakpoints and steps across classic scripts", () => {
    const debuggerInstance = create();
    const result = debuggerInstance.run({ command: "start", scripts: [
      { fileName: "a.js", source: "var count = 2;" },
      { fileName: "b.js", source: "count += 3;\nconsole.log(count);" },
    ], fileBreakpoints: [{ fileName: "b.js", line: 1 }] });
    expect(result).toMatchObject({ state: "paused", fileName: "b.js", line: 1, scope: { count: "2" } });
    expect(debuggerInstance.run({ command: "over" })).toMatchObject({ state: "paused", fileName: "b.js", line: 2 });
    expect(debuggerInstance.run({ command: "continue" })).toMatchObject({ state: "finished", output: ["5"] });
  });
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
