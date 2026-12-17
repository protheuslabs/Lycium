import { describe, expect, it } from "vitest";
import { editTimeEntry, secondsOnLocalDay, type TimeEntry } from "./timeTrackerModel";

const entry: TimeEntry = { id: "a", activity: "Read", project: "Study", seconds: 3600, endedAt: new Date(2026, 11, 16, 0, 30).toISOString() };
describe("time tracker entries", () => {
  it("validates edits and preserves the session end time", () => {
    const entries = [entry];
    expect(editTimeEntry(entries, "a", { activity: " Edit ", project: " Course ", seconds: 120 })[0])
      .toEqual({ ...entry, activity: "Edit", project: "Course", seconds: 120 });
    expect(editTimeEntry(entries, "a", { activity: "Edit", project: "Course", seconds: -1 })).toBe(entries);
  });
  it("allocates a session crossing midnight to the correct local days", () => {
    expect(secondsOnLocalDay(entry, new Date(2026, 11, 15, 12))).toBe(1800);
    expect(secondsOnLocalDay(entry, new Date(2026, 11, 16, 12))).toBe(1800);
    expect(secondsOnLocalDay({ ...entry, endedAt: "invalid" }, new Date())).toBe(0);
  });
});
