import { describe, expect, it } from "vitest";
import { addHabit, DEFAULT_HABIT_DATA, getHabitMonthSummary, getHabitStreak, getHabitWeekCount, removeHabit, renameHabit, toggleHabitDate } from "./habitModel";

describe("habit model", () => {
  it("renames a habit without losing its check-ins", () => {
    const data = toggleHabitDate(addHabit(DEFAULT_HABIT_DATA, "Read", "a", 1), "a", "2026-12-07");
    expect(renameHabit(data, "a", " Read notes ").habits[0]).toMatchObject({ title: "Read notes", completedDates: ["2026-12-07"] });
    expect(renameHabit(data, "a", " ")).toBe(data);
  });
  it("adds habits with trimmed names and rejects blank entries", () => {
    const data = addHabit(DEFAULT_HABIT_DATA, " Read daily ", "a", 1);
    expect(data.habits[0].title).toBe("Read daily");
    expect(addHabit(data, "  ", "b", 2)).toBe(data);
  });

  it("toggles a date without changing other habits or duplicate dates", () => {
    const data = addHabit(addHabit(DEFAULT_HABIT_DATA, "Read", "a", 1), "Walk", "b", 2);
    const once = toggleHabitDate(data, "a", "2026-12-07");
    const twice = toggleHabitDate(once, "a", "2026-12-07");
    expect(once.habits[0].completedDates).toEqual(["2026-12-07"]);
    expect(twice.habits[0].completedDates).toEqual([]);
    expect(once.habits[1]).toEqual(data.habits[1]);
  });

  it("calculates consecutive streaks and current week check-ins", () => {
    const base = addHabit(DEFAULT_HABIT_DATA, "Read", "a", 1);
    const habit = { ...base.habits[0], completedDates: ["2026-12-01", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-09"] };
    expect(getHabitStreak(habit, "2026-12-07")).toBe(3);
    expect(getHabitStreak(habit, "2026-12-08")).toBe(3);
    expect(getHabitWeekCount(habit, "2026-12-07")).toBe(1);
    expect(getHabitStreak({ ...habit, completedDates: ["2026-12-01"] }, "2026-12-07")).toBe(0);
  });

  it("removes a habit", () => {
    const data = addHabit(DEFAULT_HABIT_DATA, "Read", "a", 1);
    expect(removeHabit(data, "a")).toEqual(DEFAULT_HABIT_DATA);
  });
});

it("summarizes a bounded recent window across the prior month", () => {
  const habit = { id: "a", title: "Read", createdAt: 1, completedDates: ["2026-01-31", "2026-02-01", "2026-02-28"] };
  const summary = getHabitMonthSummary(habit, 2026, 1);
  expect(summary).toHaveLength(35);
  expect(summary[0]).toEqual({ date: "2026-01-25", weekday: 0, complete: false });
  expect(summary.some(item=>item.date==="2026-01-31" && item.complete)).toBe(true);
  expect(summary.at(-1)).toEqual({ date: "2026-02-28", weekday: 6, complete: true });
});

it("counts the trailing 35 days through today instead of future days at the end of a month", async () => {
  const { getHabitRecentSummary } = await import("./habitModel");
  const habit = { id:"a", title:"Read", createdAt:1, completedDates:["2026-11-01","2026-12-05","2026-12-31"] };
  const summary = getHabitRecentSummary(habit,"2026-12-05");
  expect(summary).toHaveLength(35);
  expect(summary[0]?.date).toBe("2026-11-01");
  expect(summary.at(-1)).toEqual({date:"2026-12-05",weekday:6,complete:true});
  expect(summary.filter(day=>day.complete)).toHaveLength(2);
});
