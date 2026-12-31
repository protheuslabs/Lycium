import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { readWorkbookSheets, writeWorkbookSheets, nextWorksheetName, spreadsheetPasteValues } from "./spreadsheetInterchange";

describe("spreadsheet interchange", () => {
  it("round trips multiple sheets, numbers and formulas through XLSX", () => {
    const book = writeWorkbookSheets([
      { id: "a", name: "Inputs", data: { A1: "Amount", A2: "12", B2: "=A2*2", C1: "0012" } },
      { id: "b", name: "Notes", data: { A1: "Hello, world" } },
    ]);
    const encoded = XLSX.write(book, { type: "array", bookType: "xlsx" });
    const sheets = readWorkbookSheets(XLSX.read(encoded, { type: "array", cellFormula: true }), XLSX.utils.decode_cell);
    expect(sheets.map(s => s.name)).toEqual(["Inputs", "Notes"]);
    expect(sheets[0].data).toEqual({ A1: "Amount", A2: "12", B2: "=A2*2", C1: "0012" });
  });
  it("reads quoted CSV fields", () => {
    const book = XLSX.read('Name,Note\nAda,"a,b"\n', { type: "string", raw: true });
    expect(readWorkbookSheets(book, XLSX.utils.decode_cell)[0].data.B2).toBe("a,b");
  });
  it("rejects data outside the editor bounds", () => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, { AA1: { t: "s", v: "outside" }, "!ref": "AA1" }, "Large");
    expect(() => readWorkbookSheets(book, XLSX.utils.decode_cell)).toThrow(/limit/);
  });
});

it("round trips number formats through XLSX", () => {
  const book = writeWorkbookSheets([{ id: "s", name: "Data", data: { A1: "0.25" }, numberFormats: { A1: "0.00%" } }]);
  const encoded = XLSX.write(book, { type: "array", bookType: "xlsx" });
  const sheets = readWorkbookSheets(XLSX.read(encoded, { type: "array", cellNF: true }), XLSX.utils.decode_cell);
  expect(sheets[0]?.numberFormats?.A1).toBe("0.00%");
});

it("selects the next case-insensitively unique worksheet name", () => {
  expect(nextWorksheetName(["sheet 1", "Sheet 3"])).toBe("Sheet 2");
  expect(nextWorksheetName(["Sheet 2"])).toBe("Sheet 1");
});
it("pastes portable CRLF/CR rows and rejects entire out-of-bounds ranges", () => {
  expect(spreadsheetPasteValues("a\tb\r\nc\td\r", 39, 24)).toEqual({ Y39:"a", Z39:"b", Y40:"c", Z40:"d" });
  expect(() => spreadsheetPasteValues("a\tb", 40, 25)).toThrow("No cells were changed");
  expect(() => spreadsheetPasteValues("a\nb", 40, 0)).toThrow("No cells were changed");
});
