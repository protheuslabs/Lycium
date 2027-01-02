import { describe, expect, it } from "vitest";
import { importMarkdownTable, renderMarkdownTable } from "./markdownTableModel";

describe("Markdown spreadsheet import", () => {
  it("round-trips escaped pipes and multiline quoted cells", () => {
    const table = importMarkdownTable('Name,Note\r\nAda,"a|b\r\nsecond"\r\nLin,"text,more"', ",");
    expect(table.rows).toEqual([["Ada", "a|b\r\nsecond"], ["Lin", "text,more"]]);
    expect(renderMarkdownTable(table)).toContain("| Ada | a\\|b<br>second |");
    expect(renderMarkdownTable(table)).toContain("| Lin | text,more |");
  });
  it("keeps empty spreadsheet cells and rejects malformed row widths and quotes", () => {
    expect(importMarkdownTable("A\tB\tC\n1\t\t3", "\t").rows).toEqual([["1", "", "3"]]);
    expect(() => importMarkdownTable("A,B\n1,2,3", ",")).toThrow(/same number/);
    expect(() => importMarkdownTable('A,B\n1,"unfinished', ",")).toThrow(/Unclosed/);
    expect(() => importMarkdownTable("a".repeat(1024 * 1024 + 1), ",")).toThrow(/1 MiB/);
  });
});
