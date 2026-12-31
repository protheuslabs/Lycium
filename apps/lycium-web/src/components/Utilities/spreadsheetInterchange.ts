import type { WorkBook, WorkSheet, CellObject } from "xlsx";

export type InterchangeSheet = { id: string; name: string; data: Record<string, string>; numberFormats?: Record<string, string> };
export const WORKBOOK_MAX_ROWS = 40;
export const WORKBOOK_MAX_COLUMNS = 26;
export const WORKBOOK_MAX_SHEETS = 20;

export function readWorkbookSheets(book: WorkBook, decode: (address: string) => { r: number; c: number }): InterchangeSheet[] {
  if (!book.SheetNames.length || book.SheetNames.length > WORKBOOK_MAX_SHEETS) throw new Error("Import between 1 and 20 sheets.");
  return book.SheetNames.map((name, index) => {
    const data: Record<string, string> = {};
    const numberFormats: Record<string, string> = {};
    const sheet = book.Sheets[name];
    for (const [address, entry] of Object.entries(sheet)) {
      if (address.startsWith("!") || !/^[A-Z]+[1-9]\d*$/.test(address)) continue;
      const cell = entry as CellObject;
      if (cell.v == null && !cell.f) continue;
      const { r, c } = decode(address);
      if (r >= WORKBOOK_MAX_ROWS || c >= WORKBOOK_MAX_COLUMNS) throw new Error(`Sheet "${name}" exceeds the 26-column, 40-row workspace limit.`);
      if (cell.t === "e" && !cell.f) throw new Error(`Sheet "${name}" contains an error cell at ${address}.`);
      if (cell.z && cell.z !== "General") numberFormats[address] = String(cell.z);
      data[address] = cell.f ? `=${cell.f}` : String(cell.v ?? "");
    }
    return { id: `import-${index + 1}`, name, data, ...(Object.keys(numberFormats).length ? { numberFormats } : {}) };
  });
}

export function writeWorkbookSheets(sheets: InterchangeSheet[]): WorkBook {
  const book: WorkBook = { SheetNames: [], Sheets: {} };
  for (const { name, data, numberFormats } of sheets) {
    if (!name || name.length > 31 || /[\\/?*[\]:]/.test(name) || book.Sheets[name]) throw new Error("Sheet names must be unique and valid Excel names.");
    const sheet: WorkSheet = {};
    let maxRow = 0, maxCol = 0;
    for (const [address, value] of Object.entries(data)) {
      const match = /^([A-Z])(\d+)$/.exec(address);
      if (!match || !value) continue;
      maxRow = Math.max(maxRow, Number(match[2]) - 1);
      maxCol = Math.max(maxCol, match[1].charCodeAt(0) - 65);
      sheet[address] = value.startsWith("=") ? { t: "n", f: value.slice(1) } :
        /^-?(?:\d+\.?\d*|\.\d+)$/.test(value) && Number.isFinite(Number(value)) && !/^0\d/.test(value)
          ? { t: "n", v: Number(value) } : { t: "s", v: value };
    }
    for (const [address, format] of Object.entries(numberFormats ?? {})) {
      const cell = sheet[address] as CellObject | undefined;
      if (cell && !address.startsWith("!")) cell.z = format;
    }
    sheet["!ref"] = `A1:${String.fromCharCode(65 + maxCol)}${maxRow + 1}`;
    book.SheetNames.push(name); book.Sheets[name] = sheet;
  }
  return book;
}

export function nextWorksheetName(names: readonly string[]): string {
  const existing = new Set(names.map(name => name.toLowerCase()));
  let number = 1;
  while (existing.has(`sheet ${number}`)) number++;
  return `Sheet ${number}`;
}

/** Reject a multi-cell paste atomically if any value would fall outside the grid. */
export function spreadsheetPasteValues(text: string, startRow: number, startColumn: number): Record<string, string> {
  const rows = text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n").map(line => line.split("\t"));
  if (startRow < 1 || startColumn < 0 || startRow + rows.length - 1 > WORKBOOK_MAX_ROWS ||
    rows.some(row => startColumn + row.length > WORKBOOK_MAX_COLUMNS)) {
    throw new Error("Paste exceeds the 26-column, 40-row grid. No cells were changed.");
  }
  const values: Record<string, string> = {};
  rows.forEach((row, ri) => row.forEach((value, ci) => {
    values[`${String.fromCharCode(65 + startColumn + ci)}${startRow + ri}`] = value;
  }));
  return values;
}
