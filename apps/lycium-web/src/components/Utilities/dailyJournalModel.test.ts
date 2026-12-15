import { describe, expect, it } from "vitest";
import { localDateKey, parseJournalEntries } from "./dailyJournalModel";

describe("daily journal model", () => {
  it("uses the user's local calendar date rather than UTC", () => {
    expect(localDateKey(new Date(2026, 11, 15, 23, 30))).toBe("2026-12-15");
  });
  it("validates and filters stored entries", () => {
    expect(parseJournalEntries('{"2026-12-15":"Entry","bad":1}')).toEqual({ "2026-12-15": "Entry" });
    expect(() => parseJournalEntries("null")).toThrow(/invalid/);
  });
});
