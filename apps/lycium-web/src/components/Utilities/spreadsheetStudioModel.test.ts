import { describe, expect, it } from "vitest";
import { buildCleanSpreadsheetCsv, evaluateSpreadsheetWorkbook, profileSpreadsheetSheet, spreadsheetCellKey } from "./spreadsheetStudioModel";

const key = spreadsheetCellKey;

describe("Spreadsheet Studio formula model", () => {
  it("evaluates arithmetic with precedence, parentheses, and cell dependencies", () => {
    const result = evaluateSpreadsheetWorkbook([{ id: "s1", name: "Inputs", data: { A1: "4", B1: "=A1+2*3", C1: "=(A1+2)*3", D1: "=B1^2", E1: "=-2^2", F1: "=2^-2" } }]);
    expect(result.get(key("s1", "B1"))).toBe("10");
    expect(result.get(key("s1", "C1"))).toBe("18");
    expect(result.get(key("s1", "D1"))).toBe("100");
    expect(result.get(key("s1", "E1"))).toBe("-4");
    expect(result.get(key("s1", "F1"))).toBe("0.25");
  });

  it("recalculates common aggregations over a range and ignores blank cells", () => {
    const result = evaluateSpreadsheetWorkbook([{ id: "s1", name: "Data", data: { A1: "4", A2: "6", A4: "=SUM(A1:A3)", B1: "=AVERAGE(A1:A3)", B2: "=MIN(A1:A3)", B3: "=MAX(A1:A3)", B4: "=MEDIAN(A1:A2)", C1: "=COUNT(A1:A3)", C2: "=COUNTA(A1:A3)" } }]);
    expect(result.get(key("s1", "A4"))).toBe("10");
    expect(result.get(key("s1", "B1"))).toBe("5");
    expect(result.get(key("s1", "B2"))).toBe("4");
    expect(result.get(key("s1", "B3"))).toBe("6");
    expect(result.get(key("s1", "B4"))).toBe("5");
    expect(result.get(key("s1", "C1"))).toBe("2");
    expect(result.get(key("s1", "C2"))).toBe("2");
  });

  it("resolves relative and absolute cell references", () => {
    const result = evaluateSpreadsheetWorkbook([{ id: "s1", name: "Sheet1", data: { A1: "8", B1: "=$A$1/2", C1: "=A1+B1" } }]);
    expect(result.get(key("s1", "B1"))).toBe("4");
    expect(result.get(key("s1", "C1"))).toBe("12");
  });

  it("supports sheet-qualified references and ranges", () => {
    const result = evaluateSpreadsheetWorkbook([
      { id: "s1", name: "Input Data", data: { A1: "12", A2: "8" } },
      { id: "s2", name: "Summary", data: { A1: "='Input Data'!A1*2", A2: "=SUM('Input Data'!A1:A2)", A3: "=AVERAGE('Input Data'!A1:A2)" } },
    ]);
    expect(result.get(key("s2", "A1"))).toBe("24");
    expect(result.get(key("s2", "A2"))).toBe("20");
    expect(result.get(key("s2", "A3"))).toBe("10");
  });

  it("supports comparisons and logical functions without evaluating unused IF branches", () => {
    const result = evaluateSpreadsheetWorkbook([{ id: "s1", name: "Sheet1", data: { A1: "7", B1: "=IF(A1>5,\"pass\",1/0)", C1: "=AND(A1>=7,NOT(FALSE))", D1: "=OR(FALSE,A1<0)" } }]);
    expect(result.get(key("s1", "B1"))).toBe("pass");
    expect(result.get(key("s1", "C1"))).toBe("true");
    expect(result.get(key("s1", "D1"))).toBe("false");
  });

  it("reports circular dependencies, including across sheets", () => {
    const result = evaluateSpreadsheetWorkbook([
      { id: "s1", name: "One", data: { A1: "=B1", B1: "=A1" } },
      { id: "s2", name: "Two", data: { A1: "='One'!A1" } },
    ]);
    expect(result.get(key("s1", "A1"))).toBe("#CIRC!");
    expect(result.get(key("s1", "B1"))).toBe("#CIRC!");
    expect(result.get(key("s2", "A1"))).toBe("#CIRC!");
  });

  it("returns explicit errors for invalid references, division by zero, and bad values", () => {
    const result = evaluateSpreadsheetWorkbook([{ id: "s1", name: "Sheet1", data: { A1: "=ZZ1+1", A2: "=1/0", A3: "=\"not a number\"+2", A4: "=MissingSheet!A1" } }]);
    expect(result.get(key("s1", "A1"))).toBe("#REF!");
    expect(result.get(key("s1", "A2"))).toBe("#DIV/0!");
    expect(result.get(key("s1", "A3"))).toBe("#VALUE!");
    expect(result.get(key("s1", "A4"))).toBe("#REF!");
  });

  it("propagates errors inside aggregate ranges instead of silently skipping them", () => {
    const result = evaluateSpreadsheetWorkbook([{ id: "s1", name: "Sheet1", data: { A1: "4", A2: "=1/0", B1: "=SUM(A1:A2)", B2: "=COUNT(A1:A2)" } }]);
    expect(result.get(key("s1", "B1"))).toBe("#DIV/0!");
    expect(result.get(key("s1", "B2"))).toBe("#DIV/0!");
  });

  it("rejects unknown names and unsupported formulas", () => {
    const result = evaluateSpreadsheetWorkbook([{ id: "s1", name: "Sheet1", data: { A1: "=UNKNOWN(1)", A2: "=1;globalThis.pwned=true" } }]);
    expect(result.get(key("s1", "A1"))).toBe("#NAME?");
    expect(result.get(key("s1", "A2"))).toBe("#NAME?");
    expect((globalThis as typeof globalThis & { pwned?: boolean }).pwned).toBeUndefined();
  });

  it("keeps formulas and results tied to distinct sheet identities", () => {
    const result = evaluateSpreadsheetWorkbook([
      { id: "s1", name: "Sheet 1", data: { A1: "5" } },
      { id: "s2", name: "Sheet 2", data: { A1: "30", B1: "=A1*2" } },
    ]);
    expect(result.get(key("s1", "A1"))).toBe("5");
    expect(result.get(key("s2", "B1"))).toBe("60");
  });

  it("profiles populated, missing, duplicate, mixed, and numeric column values", () => {
    const sheet = { id: "s1", name: "Data", data: {
      A1: "Item", B1: "Cost", C1: "Note", A2: "Book", B2: "12", C2: " ok ", A3: "Pen", B3: "12", C3: " ", B4: "", A5: "Marker", B5: "=B2*2", C5: "TRUE",
    } };
    const evaluated = new Map([[key("s1", "B5"), "24"]]);
    const profile = profileSpreadsheetSheet(sheet, evaluated, true);
    expect(profile.records).toBe(4);
    expect(profile.blankRows).toBe(1);
    expect(profile.columns[0]).toMatchObject({ label: "Item", type: "Text", populated: 3, missing: 1, unique: 3, duplicates: 0 });
    expect(profile.columns[1]).toMatchObject({ type: "Number", populated: 3, missing: 1, unique: 2, duplicates: 1, numeric: { min: 12, max: 24, mean: 16 } });
    expect(profile.columns[2]).toMatchObject({ type: "Mixed", populated: 2, missing: 2 });
  });

  it("exports an optional cleaned CSV without mutating workbook cells or formulas", () => {
    const sheet = { id: "s1", name: "Data", data: { A1: "Name ", B1: "Value", A2: " Book ", B2: "4", A4: "Pen", B4: "=2+4" } };
    const evaluated = evaluateSpreadsheetWorkbook([sheet]);
    const csv = buildCleanSpreadsheetCsv(sheet, evaluated, { firstRowIsHeader: true, trimText: true, removeBlankRows: true });
    expect(csv).toBe('"Name","Value"\r\n"Book","4"\r\n"Pen","6"');
    expect(sheet.data.A2).toBe(" Book ");
    expect(sheet.data.B4).toBe("=2+4");
  });
});

it("supports ABS for a signed formula result and checks its arity", () => {
  const result = evaluateSpreadsheetWorkbook([{ id: "s", name: "Data", data: { A1: "-12", B1: "=ABS(A1)", B2: "=ABS(A1,2)" } }]);
  expect(result.get(key("s", "B1"))).toBe("12");
  expect(result.get(key("s", "B2"))).toBe("#VALUE!");
});

it("propagates numeric overflow even through aggregates and comparisons", () => {
  const result = evaluateSpreadsheetWorkbook([{ id: "s", name: "Data", data: { A1: "=SUM(1e308,1e308)", B1: "=A1>0", C1: "=1e999>0" } }]);
  expect(result.get(key("s", "A1"))).toBe("#NUM!");
  expect(result.get(key("s", "B1"))).toBe("#NUM!");
  expect(result.get(key("s", "C1"))).toBe("#NUM!");
});
