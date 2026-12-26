import { describe, expect, it } from "vitest";
import { importSnippetLibrary, uniqueSnippetShortcut } from "./textExpanderModel";
const original = [{ id: "one", shortcut: ";a", title: "Original", body: "  line\n" }];
describe("snippet libraries", () => {
  it("preserves an edited snippet's own shortcut, not another's", () => {
    expect(uniqueSnippetShortcut(";A", original, "one")).toBe(";A");
    expect(uniqueSnippetShortcut(";A", original)).toBe(";A2");
  });
  it("appends and renames conflicts without overwriting stored snippets", () => {
    const result = importSnippetLibrary(JSON.stringify([...original, {id:"one",shortcut:";A",title:"New",body:"  kept\n"}]), original, () => "two");
    expect(result.added).toBe(1);
    expect(result.snippets).toEqual([...original,{ id:"two",shortcut:";A2",title:"New",body:"  kept\n"}]);
  });
  it("rejects invalid records atomically", () => {
    expect(() => importSnippetLibrary(JSON.stringify([...original,{shortcut:"",title:"bad",body:"foo"}]), original, () => "two")).toThrow();
    expect(original).toHaveLength(1);
  });
});
