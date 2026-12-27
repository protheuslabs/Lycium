import { describe, expect, it } from "vitest";
import { parseDelimitedTable, renderMarkdownTable } from "./markdownTableModel";

describe("markdown table model", () => {
  it("renders alignment markers and escaped pipes", () => {
    expect(renderMarkdownTable(["Name", "Score"], [["Ada | Lin", "9"]], ["left", "right"])).toBe("| Name | Score |\n| :--- | ---: |\n| Ada \\| Lin | 9 |");
  });

  it("imports comma or tab tables, including quoted commas", () => {
    expect(parseDelimitedTable("Name,Score\n\"Ada, Lin\",9")).toEqual({ headers: ["Name", "Score"], rows: [["Ada, Lin", "9"]] });
    expect(parseDelimitedTable("Name\tScore\nAda\t9\n")).toEqual({ headers: ["Name", "Score"], rows: [["Ada", "9"]] });
  });
});
