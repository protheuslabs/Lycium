import { describe, expect, it } from "vitest";
import { addTrackedCourse, DEFAULT_GRADE_TRACKER, normalizeGradeTracker, removeTrackedCourse, termCredits, termGpa, updateTrackedCourse } from "./gradeTrackerModel";

describe("Grade Tracker model", () => {
  it("calculates credit-weighted term GPA using the existing GPA model", () => {
    const data = addTrackedCourse(addTrackedCourse(DEFAULT_GRADE_TRACKER, { id: "chem", name: "Chemistry", credits: 3, grade: "A" }), { id: "math", name: "Math", credits: 1, grade: "B" });
    expect(termGpa(data)).toBe(3.75);
    expect(termCredits(data)).toBe(4);
  });
  it("validates courses and updates or removes records", () => {
    expect(() => addTrackedCourse(DEFAULT_GRADE_TRACKER, { id: "bad", name: "Bad", credits: 0, grade: "A" })).toThrow();
    const course = addTrackedCourse(DEFAULT_GRADE_TRACKER, { id: "x", name: "Biology", credits: 3, grade: "A" });
    expect(termGpa(updateTrackedCourse(course, "x", { grade: "B" }))).toBe(3);
    expect(termGpa(removeTrackedCourse(course, "x"))).toBeNull();
  });
  it("drops malformed stored entries and bounds the scale", () => {
    expect(normalizeGradeTracker({ scale: "bogus", courses: [{ id: "x", name: "ok", credits: 2, grade: "A" }, { id: "bad" }] })).toEqual({ scale: "4.0", courses: [{ id: "x", name: "ok", credits: 2, grade: "A" }] });
  });
});
