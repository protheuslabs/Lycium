import { describe, expect, it } from "vitest";
import { safeUtilityCsv } from "./UtilityDownloadButton";

describe("utility CSV exports", () => {
  it("quotes values and neutralizes formula-like labels", () => {
    expect(safeUtilityCsv([["Label", "Value"], ["=SUM(A1)", "a,b"], ['a"b', "  +1"]]))
      .toBe('Label,Value\r\n\'=SUM(A1),"a,b"\r\n"a""b",\'  +1');
  });
});
