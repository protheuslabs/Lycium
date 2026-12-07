import { describe, expect, it } from "vitest";
import { formatCitation, pickRandomEntry, pomodoroSeconds } from "./AcademicAdvancedUtilityModel";

describe("basic citation formatting", () => {
  it("formats supplied author, title, year, and publisher in common styles", () => {
    expect(formatCitation("APA", "Ada Lovelace", "Notes on the Engine", "1843", "Scientific Memoirs", "")).toBe("Lovelace, A. (1843). Notes on the Engine. Scientific Memoirs.");
    expect(formatCitation("MLA", "Ada Lovelace", "Notes on the Engine", "1843", "Scientific Memoirs", "https://example.org")).toBe("Lovelace, Ada. “Notes on the Engine.” Scientific Memoirs, 1843. https://example.org.");
    expect(formatCitation("Chicago", "Ada Lovelace; Alan Turing", "Notes", "2024", "Lycium Press", "")).toContain("Lovelace, Ada, and Alan Turing.");
  });
  it("requires minimum bibliographic metadata", () => {
    expect(() => formatCitation("APA", "", "Book", "2024", "Publisher", "")).toThrow("author, a title, and a year");
    expect(() => formatCitation("APA", "A Person", "Book", "24", "Publisher", "")).toThrow("four-digit");
  });
});

describe("random entry picker", () => {
  it("chooses a supplied entry using the injected random source", () => {
    expect(pickRandomEntry("Ada\nAlan\nGrace", () => .5)).toEqual({ entries: ["Ada", "Alan", "Grace"], selected: "Alan" });
    expect(pickRandomEntry("only", () => 0).selected).toBe("only");
  });
  it("rejects empty entries and invalid random values", () => {
    expect(() => pickRandomEntry(" ; \n , ")).toThrow("at least one item");
    expect(() => pickRandomEntry("A", () => 1)).toThrow("from 0 (inclusive)");
  });
});

describe("Pomodoro interval validation", () => {
  it("converts whole-minute intervals to seconds", () => {
    expect(pomodoroSeconds(25)).toBe(1500);
    expect(pomodoroSeconds(1)).toBe(60);
  });
  it("rejects fractions and out-of-range intervals", () => {
    expect(() => pomodoroSeconds(.5)).toThrow("from 1 to 180");
    expect(() => pomodoroSeconds(181)).toThrow("from 1 to 180");
  });
});
