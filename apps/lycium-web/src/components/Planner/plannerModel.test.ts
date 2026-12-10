import { describe, expect, it } from "vitest";
import { buildPlannerIcs, computeDayEventLayout, expandEventsForDate, formatHourLabel, getMonthGridDates, getWeekDates, removeSourceManagedEvents, toIsoDate, upsertSourceManagedEvent, type PlannerEvent } from "./plannerModel";

describe("plannerModel", () => {
  it("computes Monday-start week dates", () => {
    const wed = new Date("2026-12-09T12:00:00");
    const week = getWeekDates(wed);
    expect(week).toHaveLength(7);
    expect(toIsoDate(week[0]!)).toBe("2026-12-07");
    expect(toIsoDate(week[6]!)).toBe("2026-12-13");
  });

  it("expands weekly recurring events", () => {
    const events: PlannerEvent[] = [
      { id: "1", title: "Chemistry", dateIso: "2026-12-07", startHour: 8, durationHours: 1.5, calendarId: "classes", recurrence: "weekly" },
    ];
    expect(expandEventsForDate(events, "2026-12-14")).toHaveLength(1);
    expect(expandEventsForDate(events, "2026-12-15")).toHaveLength(0);
  });

  it("formats hours and builds valid ICS output", () => {
    expect(formatHourLabel(9.5)).toBe("9:30 AM");
    const ics = buildPlannerIcs([
      { id: "e1", title: "Study", dateIso: "2026-12-09", startHour: 14, durationHours: 2, calendarId: "study", recurrence: "weekly" },
    ]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Study");
    expect(ics).toContain("RRULE:FREQ=WEEKLY");
  });

  it("idempotently upserts and removes source-managed events", () => {
    const first = upsertSourceManagedEvent([], {
      title: "Midterm Exam",
      dateIso: "2026-12-10",
      startHour: 9,
      durationHours: 2,
      calendarId: "assignments",
      source: { sourceType: "exam", sourceId: "chem-midterm-1", owner: "instructor", readOnly: true, deepLink: "/courses/chem-101" },
    });
    expect(first).toHaveLength(1);

    const updated = upsertSourceManagedEvent(first, {
      title: "Midterm Exam (Room 204)",
      dateIso: "2026-12-11",
      startHour: 10,
      durationHours: 2,
      calendarId: "assignments",
      source: { sourceType: "exam", sourceId: "chem-midterm-1", owner: "instructor", readOnly: true, deepLink: "/courses/chem-101" },
    });
    expect(updated).toHaveLength(1);
    expect(updated[0]?.title).toBe("Midterm Exam (Room 204)");
    expect(updated[0]?.dateIso).toBe("2026-12-11");

    const removed = removeSourceManagedEvents(updated, "exam", "chem-midterm-1");
    expect(removed).toHaveLength(0);
  });

  it("generates accurate 28/29/30/31-day month grids with weekday alignment", () => {
    const feb2024 = getMonthGridDates(2024, 1); // Leap year Feb (29 days)
    expect(feb2024.filter((c) => c.inMonth)).toHaveLength(29);
    expect(feb2024.length % 7).toBe(0);

    const feb2025 = getMonthGridDates(2025, 1); // Non-leap Feb (28 days)
    expect(feb2025.filter((c) => c.inMonth)).toHaveLength(28);

    const dec2026 = getMonthGridDates(2026, 11); // 31 days
    expect(dec2026.filter((c) => c.inMonth)).toHaveLength(31);
  });

  it("computes side-by-side columns for overlapping events", () => {
    const layout = computeDayEventLayout([
      { id: "a", title: "A", dateIso: "2026-12-10", startHour: 9, durationHours: 2, calendarId: "classes" },
      { id: "b", title: "B", dateIso: "2026-12-10", startHour: 9.5, durationHours: 1, calendarId: "study" },
      { id: "c", title: "C", dateIso: "2026-12-10", startHour: 11, durationHours: 1, calendarId: "work" },
    ]);
    expect(layout).toHaveLength(3);
    expect(layout[0]?.totalColumns).toBe(2);
    expect(layout[0]?.column).toBe(0);
    expect(layout[1]?.column).toBe(1);
    expect(layout[2]?.column).toBe(0);
  });
});
