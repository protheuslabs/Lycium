import { describe, expect, it } from "vitest";
import { addAcademicEvent, DEFAULT_ACADEMIC_PLANNER, degreeProgress, eventsInRange, eventsOnDate, formatAcademicTime, isDateKey, removeAcademicEvent, updateSemester, weeklyWorkload } from "./academicPlannerModel";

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
