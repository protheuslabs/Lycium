import { describe, expect, it } from "vitest";
import { buildSyllabusIcs, extractSyllabusSchedule, validSyllabusItem } from "./syllabusExtractorModel";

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

  it("rejects cleared dates, invalid dates and blank titles", () => {
    expect(validSyllabusItem({title:"Exam",dateIso:""})).toBe(false);
    expect(validSyllabusItem({title:"Exam",dateIso:"2026-02-29"})).toBe(false);
    expect(validSyllabusItem({title:" ",dateIso:"2028-02-29"})).toBe(false);
    expect(validSyllabusItem({title:"Exam",dateIso:"2028-02-29"})).toBe(true);
    const [row] = extractSyllabusSchedule("Oct 15: Exam", 2026).items;
    expect(() => buildSyllabusIcs([{...row!,dateIso:""}])).toThrow();
  });
  it("includes required UTC timestamp and preserves calendar punctuation", () => {
    const [row] = extractSyllabusSchedule("Oct 15: Exam, part 1; review", 2026).items;
    const ics = buildSyllabusIcs([row!], "BIO", new Date("2026-12-28T10:12:00Z"));
    expect(ics).toContain("DTSTAMP:20261228T101200Z");
    expect(ics).toContain("Exam\\, part 1\\; review");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("folds long UTF-8 content lines without splitting characters", () => {
    const [row] = extractSyllabusSchedule("Oct 15: Exam", 2026).items;
    const title = "é🙂".repeat(50);
    const ics = buildSyllabusIcs([{...row!, title}], "BIO");
    expect(ics.split("\r\n").every(line => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(ics.replace(/\r\n /g, "")).toContain(title);
  });
  it("builds valid ICS VCALENDAR output", () => {
    const summary = extractSyllabusSchedule("Oct 15: Lab Report Due (15%)", 2026);
    const ics = buildSyllabusIcs(summary.items, "BIO 101");
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261015");
    expect(ics).toContain("SUMMARY:BIO 101: Lab Report Due (15%)");
  });
});
