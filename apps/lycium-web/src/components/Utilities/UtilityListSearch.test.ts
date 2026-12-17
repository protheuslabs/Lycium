import { describe, expect, it } from "vitest";
import { matchesUtilitySearch } from "./UtilityListSearch";

describe("utility list search", () => {
  it("matches all terms across fields without regard to case or whitespace", () => {
    expect(matchesUtilitySearch("  ALEX  friend ", "Alex Jones", "Friend")).toBe(true);
    expect(matchesUtilitySearch("alex colleague", "Alex Jones", "Friend")).toBe(false);
  });
  it("accepts empty searches and optional fields", () => {
    expect(matchesUtilitySearch("   ", undefined, "")).toBe(true);
    expect(matchesUtilitySearch("missing", undefined)).toBe(false);
  });
});
