import { describe, expect, it } from "vitest";
import { localDateKey, mergeJournalBackup, parseJournalBackup, parseJournalEntries } from "./dailyJournalModel";

describe("daily journal model", () => {
  it("uses the user's local calendar date rather than UTC", () => {
    expect(localDateKey(new Date(2026, 11, 15, 23, 30))).toBe("2026-12-15");
  });
  it("validates and filters stored entries", () => {
    expect(parseJournalEntries('{"2026-12-15":"Entry","bad":1}')).toEqual({ "2026-12-15": "Entry" });
    expect(() => parseJournalEntries("null")).toThrow(/invalid/);
  });
});

it("restores native journal backups without overwriting even blank existing dates", () => {
  const backup = parseJournalBackup('{"2026-12-24":"Old copy","2024-02-29":"Leap day","2026-12-23":"Restored"}');
  expect(mergeJournalBackup({"2026-12-24": ""}, backup)).toEqual({
    entries: {"2026-12-24": "", "2024-02-29":"Leap day", "2026-12-23":"Restored"}, added: 2, skipped: 1,
  });
});
it("rejects malformed or mixed backups atomically", () => {
  for (const raw of ['[]', 'null', '{"2026-02-29":"bad"}', '{"2026-12-23":"valid","bad":"bad"}','{"2026-12-23":12}']) {
    expect(() => parseJournalBackup(raw)).toThrow();
  }
});
