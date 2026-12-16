import { describe, expect, it } from "vitest";
import { escapeJsonPointerToken, findJsonEntries, flattenJson } from "./jsonStudioModel";

describe("JSON Studio structure helpers", () => {
  it("flattens values with escaped JSON Pointer paths", () => {
    expect(escapeJsonPointerToken("a/b~c")).toBe("a~1b~0c");
    expect(flattenJson({ "a/b": [3] })).toEqual(expect.arrayContaining([
      expect.objectContaining({ pointer: "/a~1b", key: "a/b", kind: "array" }),
      expect.objectContaining({ pointer: "/a~1b/0", preview: "3" }),
    ]));
  });
  it("searches keys, values, types and paths with a bounded result list", () => {
    const value = { learners: [{ name: "Ada", active: true }, { name: "Lin", active: false }] };
    expect(findJsonEntries(value, "ada")[0]).toMatchObject({ pointer: "/learners/0/name", key: "name" });
    expect(findJsonEntries(value, "active")).toHaveLength(2);
    expect(flattenJson(value, 2)).toHaveLength(2);
  });
});
