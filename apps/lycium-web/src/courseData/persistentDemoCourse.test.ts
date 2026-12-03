import { describe, expect, it } from "vitest";
import { validateLyciumCourseEntry } from "@lycium/contracts";
import type { LyciumCourseEntry } from "@lycium/contracts";
import courseData from "./persistentDemoCourse.json";

describe("persistent chemistry demonstration course", () => {
  it("satisfies the portable course validation contract and references hosted Library content", () => {
    const entry: LyciumCourseEntry = {
      key: "chemistry-atomic-structure-demo",
      title: courseData.title,
      data: courseData as LyciumCourseEntry["data"],
      source: "remote",
      status: "published",
    } as const;

    expect(validateLyciumCourseEntry(entry, { requireSources: true })).toEqual({ valid: true, errors: [] });
    expect(courseData.modules[0]?.sections.map(section => section.pageType)).toEqual(["learn", "apply", "learn"]);
    const quiz = courseData.modules[0]?.sections[1]?.content.find(block => block.type === "quiz") as { questions?: unknown[] } | undefined;
    expect(quiz?.questions).toHaveLength(10);
    expect(courseData.sourceRecords?.[0]?.url).toContain("book=openstax-chemistry-2015");
    expect(courseData.sourceRecords?.[0]?.url).toContain("section=openstax-chemistry-2015-");
    const reviewedRevision = { ...courseData, metadata: { ...courseData.metadata, reviewRevision: 2, reviewNote: "Verified against BYU CHEM 105 curriculum evidence for partial topic alignment." } } as LyciumCourseEntry["data"];
    expect(validateLyciumCourseEntry({ ...entry, data: reviewedRevision }, { requireSources: true })).toEqual({ valid: true, errors: [] });
  });
});
