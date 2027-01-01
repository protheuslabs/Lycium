import { describe, expect, it } from "vitest";
import { validateCitationInput, matchesSymbolSearch, pickRandomEntry, pickRandomIndexFromPool, pomodoroSeconds } from "./AcademicAdvancedUtilityModel";

describe("citation metadata validation", () => {
  it("accepts supplied source identity and a four-digit year with suffix", () => {
    expect(() => validateCitationInput({ authors: "Lovelace, Ada", title: "Notes", year: "2024a" })).not.toThrow();
  });
  it("requires minimum bibliographic metadata", () => {
    expect(() => validateCitationInput({ authors: "", title: "Book", year: "2024" })).toThrow("author, a title, and a year");
    expect(() => validateCitationInput({ authors: "A Person", title: "Book", year: "24" })).toThrow("four-digit");
  });
});

describe("random entry picker", () => {
  it("chooses a supplied entry using the injected random source", () => {
    expect(pickRandomEntry("Ada\nAlan\nGrace", () => .5)).toEqual({ entries: ["Ada", "Alan", "Grace"], index: 1, selected: "Alan" });
    expect(pickRandomEntry("only", () => 0).selected).toBe("only");
    expect(pickRandomIndexFromPool([0, 2], () => 0.9)).toBe(2);
    expect(() => pickRandomIndexFromPool([])).toThrow("All entries have been drawn");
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

it("matches a symbol name, glyph and code point consistently", () => {
  for (const query of ["capital omega","Ω"," U+03A9 ","0x03a9"]) expect(matchesSymbolSearch("Ω","capital omega",query)).toBe(true);
  expect(matchesSymbolSearch("Ω","capital omega","alpha")).toBe(false);
});
it("rejects an empty organizational author", () => {
  expect(()=>validateCitationInput({authors:"org: ",title:"Report",year:"2024"})).toThrow("organization name");
});
