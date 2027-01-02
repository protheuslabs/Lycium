import { describe, expect, it } from "vitest";
import { gatheredBatch, restoreGatheredBatches } from "./jan2LifeModel";
import { getHabitBestStreak } from "./habitModel";
import { filterReadingBooks } from "./readingTrackerModel";
import { findJournalDates } from "./dailyJournalModel";

describe("life utility workflow refinements", () => {
  it("restores interleaved groceries in original order across repeated clears without reverting remaining edits", () => {
    const a = { id: "a", name: "Apples", done: true };
    const b = { id: "b", name: "Bread", done: false };
    const c = { id: "c", name: "Carrots", done: true };
    const d = { id: "d", name: "Dates", done: false };
    const first = gatheredBatch([a, b, c, d]);
    const second = gatheredBatch([{ ...b, done: true }, d]);
    const e = { id: "e", name: "Eggs", done: false };
    const after = [{ ...d, name: "Medjool dates" }, e];
    expect(restoreGatheredBatches(after, [first, second])).toEqual([a, { ...b, done: true }, c, after[0], e]);
    expect(restoreGatheredBatches([a, ...after], [first])).toEqual([a, after[0], c, e]);
  });
  it("finds the best check-in streak across gaps, month boundaries and duplicate dates", () => {
    const habit = { id: "a", title: "Read", createdAt: 1, completedDates: ["2027-01-03", "2026-12-31", "2026-12-30", "2027-01-01", "2027-01-01", "2027-01-05", "2027-01-06"] };
    expect(getHabitBestStreak(habit, "2027-01-03")).toBe(3);
    expect(getHabitBestStreak(habit, "2026-12-31")).toBe(2);
    expect(getHabitBestStreak({ ...habit, completedDates: [] }, "2027-01-03")).toBe(0);
  });
  it("filters books by exact completion, not rounded percentage", () => {
    const active = { id: "a", title: "Almost", currentPage: 999, totalPages: 1000 };
    const done = { id: "d", title: "Done", currentPage: 25, totalPages: 25 };
    expect(filterReadingBooks([done, active], "active")).toEqual([active]);
    expect(filterReadingBooks([done, active], "finished")).toEqual([done]);
    expect(filterReadingBooks([done, active], "all")).toEqual([done, active]);
  });
  it("finds recorded journal dates by combined date and entry terms, excluding blanks", () => {
    const entries = {"2026-12-30":"Review Physics", "2027-01-01":"  ", "2027-01-02":"Review Physics Notes", "2027-01-03":"Review Chemistry"};
    expect(findJournalDates(entries, "2027 physics")).toEqual(["2027-01-02"]);
    expect(findJournalDates(entries, "review")).toEqual(["2027-01-03","2027-01-02","2026-12-30"]);
    expect(findJournalDates(entries, "2027-01-01")).toEqual([]);
  });
});
