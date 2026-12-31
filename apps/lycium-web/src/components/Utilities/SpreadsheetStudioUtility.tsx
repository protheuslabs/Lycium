"use client";

import { SSF } from "xlsx";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { readWorkbookSheets, writeWorkbookSheets, nextWorksheetName, spreadsheetPasteValues, WORKBOOK_MAX_SHEETS } from "./spreadsheetInterchange";
import "./spreadsheetStudio.css";
import { buildCleanSpreadsheetCsv, evaluateSpreadsheetWorkbook, profileSpreadsheetSheet, spreadsheetCellKey } from "./spreadsheetStudioModel";

const COLS = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index));
const ROWS = 40;
const STORAGE_KEY = "lycium_spreadsheet_studio_v1";
type SheetData = Record<string, string>;
interface Sheet { id: string; name: string; data: SheetData; numberFormats?: Record<string, string> }
const NUMBER_FORMATS = ["General", "0", "0.00", "#,##0.00", "0.00%", "$#,##0.00", "0.00E+00"];
function formattedCell(value: string, format?: string): string {
  if (!format || !value || value.startsWith("#") || !Number.isFinite(Number(value))) return value;
  try { return SSF.format(format, Number(value)); } catch { return value; }
}

function parseCellRef(ref: string): { col: number; row: number } | null {
  const match = ref.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  const col = [...match[1]].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1;
  const row = Number(match[2]);
  return col >= 0 && col < COLS.length && row >= 1 && row <= ROWS ? { col, row } : null;
}

function columnName(index: number): string {
  let value = index + 1;
  let result = "";
  while (value > 0) { value -= 1; result = String.fromCharCode(65 + value % 26) + result; value = Math.floor(value / 26); }
  return result;
}

function initialSheets(): Sheet[] {
  return [{ id: "s1", name: "Sheet 1", data: { A1: "Item", B1: "Cost", A2: "Books", B2: "120", A3: "Lab Kit", B3: "85", A4: "Total", B4: "=SUM(B2:B3)" } }];
}

export function SpreadsheetStudioUtility() {
  const [sheets, setSheets] = useState<Sheet[]>(initialSheets);
  const [activeSheetId, setActiveSheetId] = useState("s1");
  const [selectedCell, setSelectedCell] = useState("A1");
  const [referenceDraft, setReferenceDraft] = useState<string | null>(null);
  const gridRef = useRef<HTMLTableElement>(null);
  const [saved, setSaved] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [firstRowIsHeader, setFirstRowIsHeader] = useState(true);
  const [trimText, setTrimText] = useState(false);
  const [removeBlankRows, setRemoveBlankRows] = useState(true);
  const [profileExportStatus, setProfileExportStatus] = useState("");
  const [fileStatus, setFileStatus] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { sheets?: Sheet[]; activeSheetId?: string };
        if (parsed.sheets?.length) { setSheets(parsed.sheets); setActiveSheetId(parsed.activeSheetId ?? parsed.sheets[0].id); }
      }
    } catch { /* Keep the in-memory workbook if storage is unavailable. */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setSaved(false);
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ sheets, activeSheetId })); setSaved(true); }
      catch { setSaved(false); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [sheets, activeSheetId, hydrated]);

  const activeSheet = sheets.find((sheet) => sheet.id === activeSheetId) ?? sheets[0];
  const formula = activeSheet.data[selectedCell] ?? "";
  const evaluatedCells = useMemo(() => evaluateSpreadsheetWorkbook(sheets), [sheets]);
  const dataProfile = useMemo(
    () => profileSpreadsheetSheet(activeSheet, evaluatedCells, firstRowIsHeader),
    [activeSheet, evaluatedCells, firstRowIsHeader],
  );
  const usedRange = useMemo(() => {
    let lastRow = 1; let lastCol = 0;
    Object.entries(activeSheet.data).forEach(([address, value]) => {
      if (!value) return;
      const cell = parseCellRef(address);
      if (cell) { lastRow = Math.max(lastRow, cell.row); lastCol = Math.max(lastCol, cell.col); }
    });
    return { lastRow, lastCol };
  }, [activeSheet.data]);

  const setCell = (address: string, value: string) => setSheets((current) => current.map((sheet) => sheet.id === activeSheet.id ? { ...sheet, data: { ...sheet.data, [address]: value } } : sheet));
  const moveSelection = (rowDelta: number, colDelta: number) => {
    const current = parseCellRef(selectedCell) ?? { col: 0, row: 1 };
    const row = Math.max(1, Math.min(ROWS, current.row + rowDelta));
    const col = Math.max(0, Math.min(COLS.length - 1, current.col + colDelta));
    const next = `${columnName(col)}${row}`;
    setSelectedCell(next);
    gridRef.current?.querySelector<HTMLInputElement>(`[data-cell-address="${next}"]`)?.focus();
  };
  const addSheet = () => {
    if (sheets.length >= WORKBOOK_MAX_SHEETS) return;
    const id = crypto.randomUUID(); const sheet = { id, name: nextWorksheetName(sheets.map(sheet => sheet.name)), data: {} };
    setSheets((current) => [...current, sheet]); setActiveSheetId(id); setSelectedCell("A1");
  };
  const importWorkbook = async (file?: File) => {
    if (!file) return;
    try {
      if (!/\.(csv|xlsx)$/i.test(file.name) || file.size > 10 * 1024 * 1024) throw new Error("Choose a CSV or XLSX file under 10 MiB.");
      const xlsx = await import("xlsx");
      const book = xlsx.read(await file.arrayBuffer(), { type: "array", cellFormula: true, cellNF: true, raw: true });
      const imported = readWorkbookSheets(book, xlsx.utils.decode_cell);
      if (!window.confirm("Replace the current workbook with the imported file?")) return;
      setSheets(imported); setActiveSheetId(imported[0].id); setSelectedCell("A1");
      setFileStatus(`Imported ${imported.length} sheet(s). Review formulas in the workspace.`);
    } catch (error) { setFileStatus(error instanceof Error ? error.message : "Could not import workbook."); }
  };
  const exportWorkbook = async () => {
    try {
      const xlsx = await import("xlsx");
      const bytes = xlsx.write(writeWorkbookSheets(sheets), { bookType: "xlsx", type: "array" }) as ArrayBuffer;
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = "workbook.xlsx"; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFileStatus("Workbook exported.");
    } catch (error) { setFileStatus(error instanceof Error ? error.message : "Could not export workbook."); }
  };
  const exportCsv = () => {
    const rows = Array.from({ length: usedRange.lastRow }, (_, row) => Array.from({ length: usedRange.lastCol + 1 }, (_, col) => {
      const address = `${columnName(col)}${row + 1}`;
      const value = (evaluatedCells.get(spreadsheetCellKey(activeSheet.id, address)) ?? activeSheet.data[address] ?? "").replace(/"/g, '""');
      return `"${value}"`;
    }).join(","));
    const url = URL.createObjectURL(new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${activeSheet.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };

  const exportCleanedCsv = () => {
    const contents = buildCleanSpreadsheetCsv(activeSheet, evaluatedCells, { firstRowIsHeader, trimText, removeBlankRows });
    const url = URL.createObjectURL(new Blob([contents], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeSheet.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-cleaned.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    setProfileExportStatus("Cleaned CSV exported. Your workbook was not changed.");
  };

  const pasteCells = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text/plain");
    if (!text.includes("\t") && !text.includes("\n") && !text.includes("\r")) return;
    event.preventDefault();
    const start = parseCellRef(event.currentTarget.dataset.cellAddress ?? selectedCell); if (!start) return;
    try {
      const values = spreadsheetPasteValues(text, start.row, start.col);
      setSheets(current => current.map(sheet => sheet.id === activeSheet.id ? { ...sheet, data: { ...sheet.data, ...values } } : sheet));
      setFileStatus(`Pasted ${Object.keys(values).length} cell(s).`);
    } catch (error) {
      setFileStatus(error instanceof Error ? error.message : "Could not paste cells.");
    }
  };

  return (
    <section className="spreadsheet-studio" aria-label="Spreadsheet workspace">
      <header className="spreadsheet-toolbar">
        <div className="spreadsheet-brand"><strong>{activeSheet.name}</strong><span>{saved ? "Saved on this device" : "Saving…"}</span></div>
        <div className="spreadsheet-actions"><input ref={fileInput} type="file" accept=".csv,.xlsx" hidden onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void importWorkbook(file); }}/><button type="button" onClick={() => fileInput.current?.click()}>Import CSV / XLSX</button><button type="button" onClick={() => void exportWorkbook()}>Export XLSX</button><button type="button" aria-pressed={profileOpen} onClick={() => setProfileOpen((open) => !open)}>Data profile</button><button type="button" onClick={addSheet} disabled={sheets.length >= WORKBOOK_MAX_SHEETS} title={sheets.length >= WORKBOOK_MAX_SHEETS ? "20 sheet workspace limit reached" : "Add sheet"}>＋ Sheet</button><button type="button" className="primary" onClick={exportCsv}>Export CSV</button></div>
      </header>
      {fileStatus && <p role="status">{fileStatus}</p>}
      {profileOpen && <section className="spreadsheet-profile" aria-label="Dataset profile">
        <div className="spreadsheet-profile-heading"><div><h2>Data profile</h2><p>{dataProfile.records} data rows · {dataProfile.columns.length} columns · {dataProfile.blankRows} fully blank rows</p></div><button type="button" onClick={() => setProfileOpen(false)} aria-label="Close data profile">×</button></div>
        <div className="spreadsheet-profile-summary" aria-label="Dataset summary">
          <div><span>Rows</span><strong>{dataProfile.records}</strong></div>
          <div><span>Nonblank</span><strong>{dataProfile.records - dataProfile.blankRows}</strong></div>
          <div><span>Blank rows</span><strong>{dataProfile.blankRows}</strong></div>
          <div><span>Columns</span><strong>{dataProfile.columns.length}</strong></div>
        </div>
        <div className="spreadsheet-profile-options" role="group" aria-label="Cleaning preview options">
          <label><input type="checkbox" checked={firstRowIsHeader} onChange={(event) => { setFirstRowIsHeader(event.target.checked); setProfileExportStatus(""); }} /> First row contains headers</label>
          <label><input type="checkbox" checked={trimText} onChange={(event) => { setTrimText(event.target.checked); setProfileExportStatus(""); }} /> Trim surrounding whitespace</label>
          <label><input type="checkbox" checked={removeBlankRows} onChange={(event) => { setRemoveBlankRows(event.target.checked); setProfileExportStatus(""); }} /> Remove fully blank rows</label>
        </div>
        <div className="spreadsheet-profile-table-scroll"><table className="spreadsheet-profile-table">
          <caption>Column summaries based on calculated cell values</caption>
          <thead><tr><th>Column</th><th>Type</th><th>Filled</th><th>Missing</th><th>Unique</th><th>Duplicates</th><th>Numeric range / mean</th></tr></thead>
          <tbody>{dataProfile.columns.map((column) => <tr key={column.address}>
            <th scope="row"><strong>{column.label}</strong><small>{column.address}</small></th>
            <td>{column.type}</td><td>{column.populated}</td><td>{column.missing}</td><td>{column.unique}</td><td>{column.duplicates}</td>
            <td>{column.numeric ? `${column.numeric.min}–${column.numeric.max} · avg ${column.numeric.mean.toFixed(2)}` : "—"}</td>
          </tr>)}</tbody>
        </table></div>
        <div className="spreadsheet-profile-export"><p>Preview settings affect this CSV export only; source cells and formulas remain unchanged.</p><button type="button" className="primary" onClick={exportCleanedCsv}>Export cleaned CSV</button>{profileExportStatus && <span role="status">{profileExportStatus}</span>}</div>
      </section>}
      <div className="spreadsheet-formula-bar">
        <input aria-label="Cell reference" value={referenceDraft ?? selectedCell}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setReferenceDraft(event.target.value.toUpperCase())}
          onBlur={() => { const ref = referenceDraft?.trim(); if (ref && parseCellRef(ref)) setSelectedCell(ref); setReferenceDraft(null); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") { event.preventDefault(); const ref = (referenceDraft ?? selectedCell).trim(); if (parseCellRef(ref)) { setSelectedCell(ref); setReferenceDraft(null); gridRef.current?.querySelector<HTMLInputElement>(`[data-cell-address="${ref}"]`)?.focus(); } }
            if (event.key === "Escape") { setReferenceDraft(null); }
          }} />
        <span aria-hidden="true">fx</span>
        <input aria-label={`Formula or value for ${selectedCell}`} value={formula} onChange={(event) => setCell(selectedCell, event.target.value)} placeholder="Enter a value or formula, e.g. =SUM(B2:B4)" />
      </div>
      <label className="spreadsheet-number-format">Number format
        <select aria-label="Cell number format" value={activeSheet.numberFormats?.[selectedCell] ?? "General"} onChange={event => {
          const format = event.target.value;
          setSheets(current => current.map(sheet => sheet.id === activeSheet.id ? { ...sheet, numberFormats: { ...sheet.numberFormats, [selectedCell]: format } } : sheet));
        }}>
          {Array.from(new Set([...NUMBER_FORMATS, activeSheet.numberFormats?.[selectedCell] ?? "General"])).map(format => <option key={format}>{format}</option>)}
        </select>
      </label>
      <div className="spreadsheet-grid-scroll">
        <table ref={gridRef} className="spreadsheet-grid" aria-label={`${activeSheet.name} cells`}>
          <thead><tr><th aria-label="Row numbers" />{COLS.map((col) => <th key={col}>{col}</th>)}</tr></thead>
          <tbody>{Array.from({ length: ROWS }, (_, rowIndex) => {
            const row = rowIndex + 1;
            return <tr key={row}><th scope="row">{row}</th>{COLS.map((col) => {
              const address = `${col}${row}`; const selected = address === selectedCell;
              const value = evaluatedCells.get(spreadsheetCellKey(activeSheet.id, address)) ?? activeSheet.data[address] ?? "";
              return <td key={address} className={selected ? "is-selected" : ""}>
                <input data-cell-address={address} aria-label={`${address}${selected ? ", selected" : ""}${value.startsWith("#") ? `, error ${value}` : ""}`} className={value.startsWith("#") ? "is-error" : undefined} title={value.startsWith("#") ? value : undefined} value={selected ? formula : formattedCell(value, activeSheet.numberFormats?.[address])} onFocus={() => setSelectedCell(address)} onChange={(event) => setCell(address, event.target.value)} onPaste={pasteCells} onKeyDown={(event) => {
                  if (event.key === "Enter") { event.preventDefault(); moveSelection(1, 0); }
                  if (event.key === "Tab") { event.preventDefault(); moveSelection(0, event.shiftKey ? -1 : 1); }
                  if (event.key === "Escape") event.currentTarget.blur();
                }} />
              </td>;
            })}</tr>;
          })}</tbody>
        </table>
      </div>
      <footer className="spreadsheet-sheetbar"><div role="tablist" aria-label="Sheets">{sheets.map((sheet) => <button key={sheet.id} role="tab" aria-selected={activeSheet.id === sheet.id} type="button" onClick={() => { setActiveSheetId(sheet.id); setSelectedCell("A1"); }}>{sheet.name}</button>)}</div><span>Used range: A1:{columnName(usedRange.lastCol)}{usedRange.lastRow}</span></footer>
    </section>
  );
}
