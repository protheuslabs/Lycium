import { describe, expect, it } from "vitest";
import { addTrackedCourse, archiveGradeTerm, cumulativeGradeGpa, DEFAULT_GRADE_TRACKER, historicalTermGpa, normalizeGradeTracker, removeGradeTerm, reopenGradeTerm, removeTrackedCourse, termCredits, termGpa, updateTrackedCourse } from "./gradeTrackerModel";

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
    expect(normalizeGradeTracker({ scale: "bogus", courses: [{ id: "x", name: "ok", credits: 2, grade: "A" }, { id: "bad" }] })).toEqual({ scale: "4.0", courses: [{ id: "x", name: "ok", credits: 2, grade: "A" }], terms: [] });
  });
  it("archives a named term, preserves course records, and computes cumulative GPA by credits", () => {
    const term1 = addTrackedCourse(addTrackedCourse(DEFAULT_GRADE_TRACKER, { id: "chem", name: "Chemistry", credits: 3, grade: "A" }), { id: "math", name: "Math", credits: 1, grade: "B" });
    const archived = archiveGradeTerm(term1, { id: "fall", name: " Fall 2025 ", courses: [] });
    expect(archived.courses).toEqual([]);
    expect(archived.terms[0]?.name).toBe("Fall 2025");
    expect(historicalTermGpa(archived.terms[0]!, archived.scale)).toBe(3.75);
    const current = addTrackedCourse(archived, { id: "bio", name: "Biology", credits: 4, grade: "A" });
    expect(cumulativeGradeGpa(current)).toBe(3.875);
    expect(removeGradeTerm(current, "fall").terms).toEqual([]);
  });
  it("requires courses and a label before archiving a semester", () => {
    expect(() => archiveGradeTerm(DEFAULT_GRADE_TRACKER, { id: "empty", name: "Fall", courses: [] })).toThrow("at least one course");
    const one = addTrackedCourse(DEFAULT_GRADE_TRACKER, { id: "x", name: "Chemistry", credits: 3, grade: "A" });
    expect(() => archiveGradeTerm(one, { id: "fall", name: " ", courses: [] })).toThrow("semester name");
  });
});

it("updates valid course identity and rejects invalid patches without dropping records", () => {
  const one = addTrackedCourse(DEFAULT_GRADE_TRACKER,{id:"a",name:"History",credits:3,grade:"A"});
  expect(updateTrackedCourse(one,"a",{name:" History II ",credits:1}).courses[0]).toEqual({id:"a",name:"History II",credits:1,grade:"A"});
  expect(() => updateTrackedCourse(one,"a",{name:" ",credits:0})).toThrow();
  expect(one.courses).toHaveLength(1);
});
it("reopens an archived term without duplication and refuses to overwrite active courses", () => {
  const one = addTrackedCourse(DEFAULT_GRADE_TRACKER,{id:"a",name:"History",credits:3,grade:"A"});
  const archived = archiveGradeTerm(one,{id:"term",name:"Fall",courses:[]});
  const reopened = reopenGradeTerm(archived,"term");
  expect(reopened.courses).toEqual(one.courses);
  expect(reopened.terms).toEqual([]);
  expect(cumulativeGradeGpa(reopened)).toBe(cumulativeGradeGpa(archived));
  expect(() => reopenGradeTerm({...archived,courses:one.courses},"term")).toThrow();
});
