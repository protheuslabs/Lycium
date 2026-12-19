import { describe, expect, it } from "vitest";
import { createStudioTestReport } from "./codeStudioTests";

describe("studio test reports", () => {
  it("preserves failures and source locations in an independent versioned report", () => {
    const results = [{ name: "sum", passed: false, error: "Mismatch", location: { fileName: "sum.test.ts", line: 4, column: 2 } }];
    const report = createStudioTestReport("project", results, 100, 135);
    results[0]!.location.line = 9;
    expect(report).toMatchObject({ schemaVersion: 1, projectId: "project", durationMs: 35, passed: 0, failed: 1,
      results: [{ name: "sum", location: { line: 4 } }] });
  });
});
