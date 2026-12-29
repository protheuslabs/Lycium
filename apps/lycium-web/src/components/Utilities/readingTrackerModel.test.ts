import { describe, expect, it } from "vitest";
import { requiredDailyPages, updateReadingPage } from "./readingTrackerModel";
const book = { id: "1", title: "Book", currentPage: 10, totalPages: 100, targetDate: "2027-01-03" };
describe("reading tracker", () => {
  it("includes both today and the finish date in the target pace", () => {
    expect(requiredDailyPages(book, new Date(2027, 0, 1))).toBe(30);
    expect(requiredDailyPages(book, new Date(2027, 0, 3))).toBe(90);
    expect(requiredDailyPages(book, new Date(2027, 0, 4))).toBe(null);
  });
  it("rejects blank or fractional page entries and permits intentional zero", () => {
    for (const input of ["", "1.5", "-1", "Infinity"]) expect(updateReadingPage(book, input)).toBe(book);
    expect(updateReadingPage(book, "0").currentPage).toBe(0);
    expect(updateReadingPage(book, "101").currentPage).toBe(100);
  });
});
