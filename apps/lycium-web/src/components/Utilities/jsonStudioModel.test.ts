import { describe, expect, it } from "vitest";
import { describeJsonParseError, escapeJsonPointerToken, findJsonEntries, flattenJson, sortJsonKeys } from "./jsonStudioModel";

describe("JSON Studio structure helpers", () => {
  it("flattens values with escaped JSON Pointer paths", () => {
    expect(escapeJsonPointerToken("a/b~c")).toBe("a~1b~0c");
    expect(flattenJson({ "a/b": [3] })).toEqual(expect.arrayContaining([
      expect.objectContaining({ pointer: "/a~1b", key: "a/b", kind: "array" }),
      expect.objectContaining({ pointer: "/a~1b/0", preview: "3" }),
    ]));
    expect(flattenJson({ "": 1 })[0].pointer).toBe("");
    expect(flattenJson({ "": 1 })[1].pointer).toBe("/");
  });
  it("searches keys, values, types and paths with a bounded result list", () => {
    const value = { learners: [{ name: "Ada", active: true }, { name: "Lin", active: false }] };
    expect(findJsonEntries(value, "ada")[0]).toMatchObject({ pointer: "/learners/0/name", key: "name" });
    expect(findJsonEntries(value, "active")).toHaveLength(2);
    expect(flattenJson(value, 2)).toHaveLength(2);
  });
  it("searches beyond the initial display limit while bounding matches", () => {
    const value = Array.from({ length: 500 }, (_, index) => ({ name: `item-${index}` }));
    expect(findJsonEntries(value, "item-499")).toEqual([expect.objectContaining({ pointer: "/499/name", preview: '"item-499"' })]);
    expect(findJsonEntries(value, "item-", 4)).toHaveLength(4);
  });
  it("sorts object keys recursively and locates a parse error", () => {
    expect(sortJsonKeys({ b: 1, a: { d: 2, c: 3 } })).toEqual({ a: { c: 3, d: 2 }, b: 1 });
    expect(describeJsonParseError("{\n  \"a\": }", new Error("Expected property name or '}' in JSON at position 8"))).toContain("line 2");
    expect(describeJsonParseError("{\n  \"a\": }", new Error("Unexpected token '}'"))).toContain("line 2, column");
  });
});
