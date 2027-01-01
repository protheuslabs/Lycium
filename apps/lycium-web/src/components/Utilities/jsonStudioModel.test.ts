import { describe, expect, it } from "vitest";
import { escapeJsonPointerToken, findJsonEntries, flattenJson, reformatJsonText } from "./jsonStudioModel";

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
});

it("formats valid JSON without changing repeated keys, large integers, exponents or escaped strings", () => {
  const source = String.raw`{"id":9007199254740993,"id":1e400,"literal":" \\ \" : , {} [ ] ","other":[],"zero":-0}`;
  const formatted = reformatJsonText(source, true);
  expect(formatted).toContain('"id": 9007199254740993,\n  "id": 1e400');
  expect(formatted).toContain('"other": []');
  expect(reformatJsonText(formatted, false)).toBe(source);
  expect(() => reformatJsonText('{"broken":}', true)).toThrow();
});
