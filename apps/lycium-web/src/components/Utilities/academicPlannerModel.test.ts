import { describe, expect, it } from "vitest";
import { addAcademicEvent, DEFAULT_ACADEMIC_PLANNER, degreeProgress, eventsInRange, eventsOnDate, expandRecurringClass, formatAcademicTime, isDateKey, removeAcademicEvent, updateSemester, weeklyWorkload } from "./academicPlannerModel";

const event = (id: string, date: string, startMinute: number | null = null) => ({ id, title: `Event ${id}`, course: "Chemistry", date, startMinute, endMinute: startMinute === null ? null : startMinute + 60, kind: "class" as const });
describe("academic planner model", () => {
  it("orders and selects calendar events by date and time", () => {
    const data = addAcademicEvent(addAcademicEvent(DEFAULT_ACADEMIC_PLANNER, event("late", "2027-01-12", 600)), event("early", "2027-01-12", 480));
    expect(eventsOnDate(data, "2027-01-12").map(item => item.id)).toEqual(["early", "late"]);
    expect(eventsInRange(data, "2027-01-12", "2027-01-12")).toHaveLength(2);
  });
  it("rejects invalid events and semester dates and removes entries", () => {
    expect(addAcademicEvent(DEFAULT_ACADEMIC_PLANNER, { ...event("bad", "2027-02-30"), title: "bad" })).toBe(DEFAULT_ACADEMIC_PLANNER);
    expect(updateSemester(DEFAULT_ACADEMIC_PLANNER, "2027-02-01", "2027-01-01")).toBe(DEFAULT_ACADEMIC_PLANNER);
    const data = addAcademicEvent(DEFAULT_ACADEMIC_PLANNER, event("x", "2027-01-12"));
    expect(removeAcademicEvent(data, "x").events).toEqual([]);
  });
  it("formats timed and all-day events", () => {
    expect(formatAcademicTime(780, 840)).toBe("1:00 PM–2:00 PM");
    expect(formatAcademicTime(null, null)).toBe("All day");
  });
  it("validates actual calendar dates", () => {
    expect(isDateKey("2027-02-28")).toBe(true);
    expect(isDateKey("2027-02-30")).toBe(false);
  });
  it("calculates degree credits and caps completed credits at each requirement", () => {
    expect(degreeProgress([{ id: "a", name: "Core", requiredCredits: 30, completedCredits: 12 }, { id: "b", name: "Electives", requiredCredits: 20, completedCredits: 25 }])).toEqual({ required: 50, completed: 32, remaining: 18, percent: 64 });
  });
  it("totals scheduled class and study workload without counting deadlines", () => {
    expect(weeklyWorkload([event("class", "2027-01-12", 540), { ...event("study", "2027-01-13", 600), kind: "study" }, { ...event("due", "2027-01-14"), kind: "deadline" }])).toMatchObject({ minutes: 120, hours: 2, classMinutes: 60, studyMinutes: 60 });
  });
});

describe("recurring class events", () => {
  it("expandRecurringClass expands weekly and biweekly class templates inside the semester", () => {
    const data = { semesterStart: "2026-01-05", semesterEnd: "2026-02-10", events: [], degreeName: "", degreeRequirements: [] };
    const template = { id: "bio", title: "Biology lecture", course: "BIO 101", date: "2026-01-08", startMinute: 540, endMinute: 630, kind: "class" as const };
    const weekly = expandRecurringClass(data, template, "weekly");
    expect(weekly.map(item => item.date)).toEqual(["2026-01-08", "2026-01-15", "2026-01-22", "2026-01-29", "2026-02-05"]);
    const biweekly = expandRecurringClass(data, template, "biweekly");
    expect(biweekly.map(item => item.date)).toEqual(["2026-01-08", "2026-01-22", "2026-02-05"]);
  });
});

it("keeps recurring dates on calendar days across DST, exceeds 16 weeks when the semester requires it, and rejects outside-semester series", () => {
  const template = event("x", "2027-01-04", 540);
  const semester = { ...DEFAULT_ACADEMIC_PLANNER, semesterStart: "2027-01-04", semesterEnd: "2027-05-31" };
  const dates = expandRecurringClass(semester, template, "weekly").map(e => e.date);
  expect(dates).toHaveLength(22);
  expect(dates.at(-1)).toBe("2027-05-31");
  expect(expandRecurringClass(semester, { ...template, date: "2027-06-07" }, "weekly")).toEqual([]);
  expect(expandRecurringClass(DEFAULT_ACADEMIC_PLANNER, template, "weekly")).toHaveLength(16);
});
it("rejects incomplete or nonfinite timed events", () => {
  expect(addAcademicEvent(DEFAULT_ACADEMIC_PLANNER, { ...event("x", "2027-01-04"), endMinute: 60 })).toBe(DEFAULT_ACADEMIC_PLANNER);
  expect(addAcademicEvent(DEFAULT_ACADEMIC_PLANNER, { ...event("x", "2027-01-04", 60), startMinute: NaN })).toBe(DEFAULT_ACADEMIC_PLANNER);
});
