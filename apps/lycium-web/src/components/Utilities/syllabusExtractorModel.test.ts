import { describe, expect, it } from "vitest";
import { buildSyllabusIcs, extractSyllabusSchedule } from "./syllabusExtractorModel";

describe("syllabus extractor model", () => {
  it("parses dates, weights, and milestone kinds from pasted syllabus lines", () => {
    const raw = `
Sep 14 - Quiz 1: Atoms (10%)
10/09/2026 Midterm Exam (25%)
2026-12-12 Final Exam comprehensive (40%)
`;
    const summary = extractSyllabusSchedule(raw, 2026);
    expect(summary.items).toHaveLength(3);
    expect(summary.items[0]).toMatchObject({ dateIso: "2026-09-14", kind: "exam", weightPercent: 10 });
    expect(summary.items[1]).toMatchObject({ dateIso: "2026-10-09", kind: "exam", weightPercent: 25 });
    expect(summary.items[2]).toMatchObject({ dateIso: "2026-12-12", kind: "exam", weightPercent: 40 });
    expect(summary.totalWeightPercent).toBe(75);
    expect(summary.weeklyLoad).toHaveLength(3);
  });

  it("builds valid ICS VCALENDAR output", () => {
    const summary = extractSyllabusSchedule("Oct 15: Lab Report Due (15%)", 2026);
    const ics = buildSyllabusIcs(summary.items, "BIO 101");
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261015");
    expect(ics).toContain("SUMMARY:BIO 101: Lab Report Due (15%)");
  });
});
