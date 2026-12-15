import { describe, expect, it } from "vitest";
import { formatCodeStudioConsoleValue, groupCodeStudioConsoleEntries, parseStructuredCodeStudioValue } from "./codeStudioConsole";

describe("Code Studio debug console serialization", () => {
  it("formats structured values and preserves circular and bigint values", () => {
    const value: Record<string, unknown> = { count: 2n };
    value.self = value;
    expect(formatCodeStudioConsoleValue(value)).toContain('"count": "2n"');
    expect(formatCodeStudioConsoleValue(value)).toContain('"self": "[Circular]"');
    expect(formatCodeStudioConsoleValue("plain text")).toBe("plain text");
    expect(formatCodeStudioConsoleValue(new Error("failure"))).toContain("failure");
  });

  it("recognizes only structured object and array console output", () => {
    expect(parseStructuredCodeStudioValue('{"ok":true}')).toEqual({ ok: true });
    expect(parseStructuredCodeStudioValue('[1,2]')).toEqual([1, 2]);
    expect(parseStructuredCodeStudioValue('"plain"')).toBeNull();
    expect(parseStructuredCodeStudioValue("{broken")).toBeNull();
  });

  it("groups only consecutive identical messages while retaining chronological order", () => {
    const entries = [
      { level: "log" as const, time: "10:00:00", text: "ready" },
      { level: "log" as const, time: "10:00:01", text: "ready" },
      { level: "warn" as const, time: "10:00:02", text: "check" },
      { level: "log" as const, time: "10:00:03", text: "ready" },
    ];
    expect(groupCodeStudioConsoleEntries(entries).map(({ text, time, repeatCount }) => ({ text, time, repeatCount }))).toEqual([
      { text: "ready", time: "10:00:00", repeatCount: 2 },
      { text: "check", time: "10:00:02", repeatCount: 1 },
      { text: "ready", time: "10:00:03", repeatCount: 1 },
    ]);
  });
});
