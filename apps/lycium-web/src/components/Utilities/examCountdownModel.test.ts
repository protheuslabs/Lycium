import { describe, expect, it } from "vitest";
import { createExamCountdown, DEFAULT_EXAM_COUNTDOWNS, getExamCountdownParts, removeExamCountdown, upcomingExamCountdowns, updateExamCountdown } from "./examCountdownModel";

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

it("reschedules an existing exam in chronological order without changing its identity", () => {
  const later = { id: "b", title: "Later", startsAt: "2027-02-01T09:00:00Z", createdAt: 2 };
  const earlier = { id: "a", title: "Earlier", startsAt: "2027-01-01T09:00:00Z", createdAt: 1 };
  const data = { exams: [earlier, later] };
  const revised = updateExamCountdown(data, "b", " New date ", "2026-12-30T09:00:00Z");
  expect(revised.exams[0]).toEqual({ ...later, title: "New date", startsAt: "2026-12-30T09:00:00Z" });
  expect(revised.exams).toHaveLength(2);
  expect(updateExamCountdown(revised, "b", " ", later.startsAt)).toBe(revised);
  expect(updateExamCountdown(revised, "b", "Title", "invalid")).toBe(revised);
});

it("excludes passed and invalid entries before taking the five nearest exams", () => {
  const now = Date.parse("2026-12-25T09:00:00Z");
  const exams = Array.from({length: 7}, (_, i) => ({id:String(i), title:String(i), createdAt:i, startsAt:new Date(now + (i-5)*60_000).toISOString()}));
  expect(upcomingExamCountdowns(exams, now).map(exam => exam.id)).toEqual(["6"]);
  expect(upcomingExamCountdowns([{ ...exams[0], startsAt: "invalid" }, ...exams], now).map(exam=>exam.id)).toEqual(["6"]);
});
