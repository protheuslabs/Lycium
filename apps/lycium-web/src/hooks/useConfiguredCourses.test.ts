import { describe, expect, it } from "vitest";
import type { CourseEntry } from "../courseTypes";
import { prioritizePublishedHostedCourses } from "./useConfiguredCourses";

function course(key: string, title: string, sectionCount: number): CourseEntry {
  return {
    key,
    title,
    source: "remote",
    status: "published",
    data: {
      title,
      modules: [{ sections: Array.from({ length: sectionCount }, (_, index) => ({ id: `${title}-${index}` })) }],
    },
  } as unknown as CourseEntry;
}

describe("prioritizePublishedHostedCourses", () => {
  it("uses the current hosted publication when the configured catalog has an older copy with the same key", () => {
    const staleCatalogCopy = course("hosted:chemistry-demo", "Old catalog snapshot", 3);
    const publishedRevision = course("hosted:chemistry-demo", "Current published revision", 7);
    const otherCourse = course("another-course", "Another course", 1);

    const merged = prioritizePublishedHostedCourses([staleCatalogCopy, otherCourse], [publishedRevision]);

    expect(merged).toEqual([publishedRevision, otherCourse]);
    expect(merged[0]?.data.modules[0]?.sections).toHaveLength(7);
  });

  it("retains configured courses that are not present in the hosted repository", () => {
    const configuredOnly = course("configured-course", "Configured course", 2);

    expect(prioritizePublishedHostedCourses([configuredOnly], [])).toEqual([configuredOnly]);
  });
});
