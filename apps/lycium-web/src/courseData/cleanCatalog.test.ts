import { describe, expect, it } from "vitest";
import { getCatalogClusterRouteEntries, getCatalogProgramRouteEntries } from "../app/catalogRouteRegistry";
import { localCourses } from "./localCourses";
import { localPrograms } from "./programs";

describe("clean catalog baseline", () => {
  it("keeps the production sample in review and does not expose it as a published catalog course", () => {
    expect(localCourses).toHaveLength(1);
    expect(localCourses[0]?.status).toBe("ready_for_review");
    expect(localPrograms).toEqual([]);
  });

  it("keeps static catalog program routes empty until generated or imported content exists", () => {
    expect(getCatalogProgramRouteEntries()).toEqual([]);
    expect(getCatalogClusterRouteEntries()).toEqual([]);
  });
});
