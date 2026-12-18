import { describe, expect, it } from "vitest";
import { buildExamCalendarEvent, createExamCountdown, DEFAULT_EXAM_COUNTDOWNS, getExamCountdownParts, removeExamCountdown } from "./examCountdownModel";

describe("exam countdown model", () => {
  it("adds valid exams in chronological order and rejects invalid values", () => {
    const later = { id: "later", title: " Later exam ", startsAt: "2027-02-01T09:00", createdAt: 2 };
    const earlier = { id: "earlier", title: "Midterm", startsAt: "2027-01-01T09:00", createdAt: 1 };
    const added = createExamCountdown(createExamCountdown(DEFAULT_EXAM_COUNTDOWNS, later), earlier);
    expect(added.exams.map(exam => exam.id)).toEqual(["earlier", "later"]);
    expect(added.exams[1].title).toBe("Later exam");
    expect(createExamCountdown(added, { ...later, id: "bad", startsAt: "invalid" })).toBe(added);
  });

  it("counts days and hours and reports due dates as past", () => {
    expect(getExamCountdownParts("2026-12-09T10:30:00Z", Date.parse("2026-12-07T08:00:00Z"))).toEqual({ valid: true, past: false, days: 2, hours: 2, minutes: 30 });
    expect(getExamCountdownParts("2026-12-06T00:00:00Z", Date.parse("2026-12-07T00:00:00Z")).past).toBe(true);
    expect(getExamCountdownParts("invalid", 0).valid).toBe(false);
  });

  it("removes one exam without changing the original data", () => {
    const data = createExamCountdown(DEFAULT_EXAM_COUNTDOWNS, { id: "one", title: "Final", startsAt: "2027-01-01T09:00", createdAt: 1 });
    expect(removeExamCountdown(data, "one")).toEqual(DEFAULT_EXAM_COUNTDOWNS);
    expect(data.exams).toHaveLength(1);
  });
});

it("exports an escaped UTC calendar event and rejects invalid dates", () => {
  const exam = { id: "exam-1", title: "Final, part 1; review\nBring notes", startsAt: "2027-01-01T09:00:00Z", createdAt: 0 };
  const calendar = buildExamCalendarEvent(exam, 0);
  expect(calendar).toContain("DTSTART:20270101T090000Z");
  expect(calendar).toContain("SUMMARY:Final\\, part 1\\; review\\nBring notes");
  expect(calendar).toContain("UID:exam-1@lycium");
  expect(() => buildExamCalendarEvent({ ...exam, startsAt: "invalid" }, 0)).toThrow();
});
