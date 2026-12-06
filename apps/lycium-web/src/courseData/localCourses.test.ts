import { describe, expect, it } from "vitest";
import { validateCourseTaxonomy } from "@lycium/contracts";
import { localCourses } from "./localCourses";

describe("local course registry", () => {
  it("exposes the artifact-first production sample for direct review", () => {
    expect(localCourses).toHaveLength(1);
    expect(localCourses[0]).toMatchObject({
      key: "general-chemistry-artifact-production-sample",
      status: "ready_for_review",
    });
    expect(localCourses[0]?.data.metadata?.contentComposition).toBe("independent-artifacts-v1");
  });

  it("keeps course keys unique", () => {
    const keys = localCourses.map((course) => course.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps every local course in a valid college and department", () => {
    for (const course of localCourses) {
      expect(validateCourseTaxonomy(course.data), course.key).toEqual([]);
    }
  });
});
