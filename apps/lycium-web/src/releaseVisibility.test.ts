import { describe, expect, it } from "vitest";
import { filterReleaseVisible, isReleaseVisible, SUBSYSTEM_RELEASE_METADATA, type ReleaseMetadata } from "./releaseVisibility";

const metadata: Readonly<Record<string, ReleaseMetadata>> = {
  internal: { status: "Internal" },
  experimental: { status: "Experimental" },
  preview: { status: "Preview" },
  production: { status: "Production" },
  flagship: { status: "Flagship" },
};

describe("release visibility", () => {
  it("shows only Production and Flagship in public mode for classified subsystems", () => {
    const ids = Object.keys(metadata);
    expect(filterReleaseVisible(ids, id => id, metadata, false)).toEqual(["production", "flagship"]);
  });

  it("starts with the major product surfaces unclassified to preserve their current public defaults", () => {
    expect(Object.keys(SUBSYSTEM_RELEASE_METADATA)).toEqual(["courses", "library", "practice", "assessments", "tools", "dashboard"]);
    expect(Object.values(SUBSYSTEM_RELEASE_METADATA).every(entry => entry.status === undefined)).toBe(true);
  });

  it("shows all classified subsystems in developer/authorized preview mode", () => {
    const ids = Object.keys(metadata);
    expect(filterReleaseVisible(ids, id => id, metadata, true)).toEqual(ids);
  });

  it("preserves current discovery defaults for unclassified subsystems", () => {
    expect(isReleaseVisible("not-reviewed", {}, false)).toBe(true);
  });

  it("does not use quality profile data as a substitute for release status", () => {
    expect(isReleaseVisible("quality-only", { "quality-only": { qualityProfile: { state: "assessed", score: 5 } } }, false)).toBe(true);
  });
});
