import { describe, expect, it } from "vitest";
import { StudioTestProgressBuffer } from "./codeStudioTestProgress";

describe("test progress buffer", () => {
  it("preserves completed cases and maps locations on timeout", () => {
    const buffer = new StudioTestProgressBuffer();
    buffer.accept({ id: "1", name: "sum", passed: false, error: "failure", durationMs: 4 });
    buffer.accept({ id: "2", name: "next", passed: true });
    const results = buffer.timeout(result => ({ ...result, location: { fileName: "test.ts", line: 3, column: 1 } }));
    expect(results).toHaveLength(3);
    expect(results[0]).toMatchObject({ id: "1", location: { line: 3 } });
    expect(results[2]).toMatchObject({ name: "Test run timeout", passed: false });
  });
  it("rejects malformed, duplicate and oversized progress", () => {
    const buffer = new StudioTestProgressBuffer();
    for (const value of [null, {}, { id: "", name: "x", passed: true }, { id: "x", name: "x", passed: true, durationMs: NaN },
      { id: "x", name: "x", passed: true, error: "x".repeat(8001) }]) buffer.accept(value);
    expect(buffer.timeout(result => result)).toEqual([]);
    buffer.accept({ id: "x", name: "first", passed: true });
    buffer.accept({ id: "x", name: "second", passed: false });
    expect(buffer.timeout(result => result)[0]).toMatchObject({ name: "first", passed: true });
  });
});
