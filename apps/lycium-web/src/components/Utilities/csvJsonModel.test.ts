import { describe, expect, it } from "vitest";
import { parseCsv, writeCsv } from "./csvJsonModel";

describe("CSV interchange", () => {
  it("round trips commas, quotes, multiline fields and empty cells", () => {
    const rows = [["name", "notes", "empty"], ["A, B", 'said "hi"\nnext line', ""], ["C", "", "last"]];
    expect(parseCsv(writeCsv(rows))).toEqual(rows);
  });
  it("handles BOM and CRLF without adding a trailing record", () => {
    expect(parseCsv("\uFEFFa,b\r\n1,2\r\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a,b,")).toEqual([["a", "b", ""]]);
  });
  it("rejects malformed quoted fields", () => {
    expect(() => parseCsv('a,"unfinished')).toThrow(/Unclosed/);
    expect(() => parseCsv('"a"x,b')).toThrow(/Unexpected/);
    expect(() => parseCsv('a"b,c')).toThrow(/Unexpected/);
  });
});
