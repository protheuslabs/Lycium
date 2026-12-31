import { describe, expect, it } from "vitest";
import { evaluateRegex, explainRegexPattern, replaceRegex } from "./regexUtilityModel";

describe("regex utility model", () => {
  it("finds global matches, capture groups, and highlight slices cleanly", () => {
    const res = evaluateRegex("([A-Z]{2,4})\\s*(\\d{3})", ["g", "i"], "Take CHEM 101 and bio204.");
    expect(res.valid).toBe(true);
    if (!res.valid) return;
    expect(res.matches).toHaveLength(2);
    expect(res.matches[0]?.groups).toEqual(["CHEM", "101"]);
    expect(res.matches[1]?.groups).toEqual(["bio", "204"]);
    expect(res.segments.filter(s => s.matched).map(s => s.text)).toEqual(["CHEM 101", "bio204"]);
  });

  it("handles zero-length regex safely without hanging and explains tokens", () => {
    const zero = evaluateRegex("^|(?=a)", ["g"], "aba");
    expect(zero.valid).toBe(true);
    const tokens = explainRegexPattern("^\\d{2,4}[a-z]+$");
    expect(tokens.map(t => t.token)).toEqual(["^", "\\d", "{2,4}", "[a-z]", "+", "$"]);
  });

  it("reports syntax errors cleanly", () => {
    const invalid = evaluateRegex("[unclosed", ["g"], "hello");
    expect(invalid.valid).toBe(false);
  });

  it("preserves named capture groups for debugging output", () => {
    const result = evaluateRegex("(?<course>[A-Z]+)-(?<number>\\d+)", ["g"], "CHEM-101");
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.matches[0]?.namedGroups).toEqual({ course: "CHEM", number: "101" });
  });

  it("replaces matches with capture references", () => {
    expect(replaceRegex("([A-Z]+)-(\\d+)", ["g"], "CHEM-101 and BIO-204", "$2 $1")).toEqual({ ok: true, text: "101 CHEM and 204 BIO" });
  });
});
