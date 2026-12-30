import { describe, expect, it } from "vitest";
import { extractWikiLinks } from "./personalWikiLinks";
describe("wiki navigation links", () => {
  it("canonicalizes whitespace and case while preserving first spelling and order", () => {
    expect(extractWikiLinks("[[ Home ]] [[HOME]] [[ ]] [[Study Notes]] [[study notes ]]")).toEqual(["Home", "Study Notes"]);
  });
  it("does not turn ordinary bracket text into a wiki link", () => {
    expect(extractWikiLinks("[Home] and [unfinished")).toEqual([]);
  });
});
