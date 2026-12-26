import { describe, expect, it } from "vitest";
import { transformText } from "./textToolsModel";

describe("text transforms", () => {
  it("sorts naturally without changing line text", () => { expect(transformText("item 10\nitem 2\nItem 1", "sort", true)).toBe("Item 1\nitem 2\nitem 10"); });
  it("supports case-insensitive deduplication and line cleanup", () => {
    expect(transformText(" Apple \napple\n\nPear ", "deduplicate", true)).toBe(" Apple \n\nPear ");
    expect(transformText(" Apple \napple\n\nPear ", "trim")).toBe("Apple\napple\n\nPear");
    expect(transformText(" Apple \napple\n\nPear ", "remove-empty")).toBe(" Apple \napple\nPear ");
  });
});

it("reverses lines without altering their contents", () => {
  expect(transformText("one\r\n two\nthree", "reverse-lines")).toBe("three\n two\none");
});

it("keeps a terminal delimiter in place when reordering lines", () => {
  expect(transformText("b\r\na\r\n", "sort")).toBe("a\nb\n");
  expect(transformText("a\nb\n", "reverse-lines")).toBe("b\na\n");
  expect(transformText("b\n\na\n", "sort")).toBe("\na\nb\n");
});
it("sorts case-insensitively without collapsing accents", () => {
  expect(transformText("éclair\nEclair", "sort", true)).toBe("Eclair\néclair");
});

it("supports title case, sentence case, descending sort, and numbered lines", () => {
  expect(transformText("hello WORLD", "title")).toBe("Hello World");
  expect(transformText("hello. world! again", "sentence")).toBe("Hello. World! Again");
  expect(transformText("item 2\nitem 10\nitem 1", "sort-desc", true)).toBe("item 10\nitem 2\nitem 1");
  expect(transformText("alpha\nbeta\n", "number-lines")).toBe("1. alpha\n2. beta\n");
});

it("shuffles lines without dropping or rewriting them", () => {
  const input = "one\ntwo\nthree\nfour";
  const shuffled = transformText(input, "shuffle-lines").split("\n").sort();
  expect(shuffled).toEqual(["four", "one", "three", "two"]);
});
