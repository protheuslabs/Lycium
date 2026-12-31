import { describe, expect, it } from "vitest";
import { importSnippetLibrary, restoreDeletedSnippet, uniqueSnippetShortcut } from "./textExpanderModel";
const original = [{ id: "one", shortcut: ";a", title: "Original", body: "  line\n" }];
describe("snippet libraries", () => {
  it("preserves an edited snippet's own shortcut, not another's", () => {
    expect(uniqueSnippetShortcut(";A", original, "one")).toBe(";A");
    expect(uniqueSnippetShortcut(";A", original)).toBe(";A2");
  });
  it("appends and renames conflicts without overwriting stored snippets", () => {
    const result = importSnippetLibrary(JSON.stringify([...original, {id:"one",shortcut:";A",title:"New",body:"  kept\n"}]), original, () => "two");
    expect(result.added).toBe(1);
    expect(result.snippets).toEqual([...original,{ id:"two",shortcut:";A2",importedFromShortcut:";A",title:"New",body:"  kept\n"}]);
  });
  it("does not append a second copy after a conflicting import", () => {
    const file = JSON.stringify([{shortcut:";a",title:"New",body:"text"}]);
    const first = importSnippetLibrary(file, original, () => "two");
    expect(importSnippetLibrary(file, first.snippets, () => "three").added).toBe(0);
  });
  it("rejects invalid records atomically", () => {
    expect(() => importSnippetLibrary(JSON.stringify([...original,{shortcut:"",title:"bad",body:"foo"}]), original, () => "two")).toThrow();
    expect(original).toHaveLength(1);
  });
});


describe("portable snippet recovery", () => {
  it("retains collision provenance on an exported backup import", () => {
    const incoming = JSON.stringify([{shortcut:";a",title:"New",body:"body"}]);
    const collision = importSnippetLibrary(incoming, original, () => "two");
    let i = 0;
    const restored = importSnippetLibrary(JSON.stringify(collision.snippets), [], () => String(++i));
    expect(restored.snippets[1]?.importedFromShortcut).toBe(";a");
    expect(importSnippetLibrary(incoming, restored.snippets, () => "three").added).toBe(0);
  });
  it("recovers multiple deletions in reverse order and original positions", () => {
    const second = {id:"two",shortcut:";b",title:"Second",body:"body"};
    const third = {id:"three",shortcut:";c",title:"Third",body:"third"};
    const intermediate = restoreDeletedSnippet([third], {snippet: second,index:0});
    expect(restoreDeletedSnippet(intermediate, {snippet:original[0]!,index:0}).map(item => item.id)).toEqual(["one","two","three"]);
  });
  it("restores a collision safely and rejects duplicate recovery", () => {
    const next = restoreDeletedSnippet(original,{snippet:{id:"two",shortcut:";a",title:"Second",body:"body"},index:1});
    expect(next[1]?.shortcut).toBe(";a2");
    expect(next[1]?.importedFromShortcut).toBe(";a");
    expect(restoreDeletedSnippet(next,{snippet:next[1]!,index:1})).toEqual(next);
  });
  it("rejects invalid optional provenance atomically", () => {
    expect(() => importSnippetLibrary(JSON.stringify([{shortcut:";a",title:"New",body:"body",importedFromShortcut:3}]),original,()=>"two")).toThrow("Invalid snippet shortcut provenance");
    expect(original).toHaveLength(1);
  });
});
