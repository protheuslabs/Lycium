import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { readWorkbookSheets, writeWorkbookSheets } from "./spreadsheetInterchange";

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
