"use client";

import React, { useEffect, useMemo, useState } from "react";
import "./spreadsheetStudio.css";

const COLS = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index));
const ROWS = 40;
const STORAGE_KEY = "lycium_spreadsheet_studio_v1";
type SheetData = Record<string, string>;
interface Sheet { id: string; name: string; data: SheetData }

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

function evalCell(key: string, data: SheetData, seen = new Set<string>()): string {
  if (seen.has(key)) return "#CIRC!";
  const raw = data[key] ?? "";
  if (!raw.startsWith("=")) return raw;
  seen.add(key);
  const expr = raw.slice(1).trim();
  const fnMatch = expr.match(/^(SUM|AVG|MIN|MAX)\(([A-Z]+\d+):([A-Z]+\d+)\)$/i);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const a = parseCellRef(fnMatch[2]); const b = parseCellRef(fnMatch[3]);
    if (!a || !b) return "#REF!";
    const vals: number[] = [];
    for (let row = Math.min(a.row, b.row); row <= Math.max(a.row, b.row); row += 1) {
      for (let col = Math.min(a.col, b.col); col <= Math.max(a.col, b.col); col += 1) {
        const value = Number.parseFloat(evalCell(`${columnName(col)}${row}`, data, new Set(seen)));
        if (Number.isFinite(value)) vals.push(value);
      }
    }
    if (!vals.length) return "0";
    if (fn === "SUM") return String(vals.reduce((sum, value) => sum + value, 0));
    if (fn === "AVG") return (vals.reduce((sum, value) => sum + value, 0) / vals.length).toFixed(2);
    return String(fn === "MIN" ? Math.min(...vals) : Math.max(...vals));
  }
  try {
    const replaced = expr.replace(/\b([A-Z]+\d+)\b/gi, (match) => {
      const value = Number.parseFloat(evalCell(match.toUpperCase(), data, new Set(seen)));
      return Number.isFinite(value) ? String(value) : "0";
    });
    if (/[^0-9+\-*/().\s]/.test(replaced)) return "#ERR";
    return String(Function(`"use strict"; return (${replaced})`)());
  } catch { return "#ERR"; }
}

function initialSheets(): Sheet[] {
  return [{ id: "s1", name: "Sheet 1", data: { A1: "Item", B1: "Cost", A2: "Books", B2: "120", A3: "Lab Kit", B3: "85", A4: "Total", B4: "=SUM(B2:B3)" } }];
}

export function SpreadsheetStudioUtility() {
  const [sheets, setSheets] = useState<Sheet[]>(initialSheets);
  const [activeSheetId, setActiveSheetId] = useState("s1");
  const [selectedCell, setSelectedCell] = useState("A1");
  const [saved, setSaved] = useState(true);
  const [hydrated, setHydrated] = useState(false);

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
    setSelectedCell(`${columnName(col)}${row}`);
  };
  const addSheet = () => {
    const id = crypto.randomUUID(); const sheet = { id, name: `Sheet ${sheets.length + 1}`, data: {} };
    setSheets((current) => [...current, sheet]); setActiveSheetId(id); setSelectedCell("A1");
  };
  const exportCsv = () => {
    const rows = Array.from({ length: usedRange.lastRow }, (_, row) => Array.from({ length: usedRange.lastCol + 1 }, (_, col) => {
      const value = evalCell(`${columnName(col)}${row + 1}`, activeSheet.data).replace(/"/g, '""');
      return `"${value}"`;
    }).join(","));
    const url = URL.createObjectURL(new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${activeSheet.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };

  const pasteCells = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text/plain");
    if (!text.includes("\t") && !text.includes("\n")) return;
    event.preventDefault();
    const start = parseCellRef(selectedCell); if (!start) return;
    const values = text.replace(/\r/g, "").replace(/\n$/, "").split("\n").map((line) => line.split("\t"));
    setSheets((current) => current.map((sheet) => {
      if (sheet.id !== activeSheet.id) return sheet;
      const data = { ...sheet.data };
      values.forEach((row, rowOffset) => row.forEach((value, colOffset) => {
        const rowIndex = start.row + rowOffset; const colIndex = start.col + colOffset;
        if (rowIndex <= ROWS && colIndex < COLS.length) data[`${columnName(colIndex)}${rowIndex}`] = value;
      }));
      return { ...sheet, data };
    }));
  };

  return (
    <section className="spreadsheet-studio" aria-label="Spreadsheet workspace">
      <header className="spreadsheet-toolbar">
        <div className="spreadsheet-brand"><strong>{activeSheet.name}</strong><span>{saved ? "Saved on this device" : "Saving…"}</span></div>
        <div className="spreadsheet-actions"><button type="button" onClick={addSheet}>＋ Sheet</button><button type="button" className="primary" onClick={exportCsv}>Export CSV</button></div>
      </header>
      <div className="spreadsheet-formula-bar">
        <input aria-label="Cell reference" value={selectedCell} onChange={(event) => { const ref = event.target.value.toUpperCase(); if (parseCellRef(ref)) setSelectedCell(ref); }} />
        <span aria-hidden="true">fx</span>
        <input aria-label={`Formula or value for ${selectedCell}`} value={formula} onChange={(event) => setCell(selectedCell, event.target.value)} placeholder="Enter a value or formula, e.g. =SUM(B2:B4)" />
      </div>
      <div className="spreadsheet-grid-scroll">
        <table className="spreadsheet-grid" aria-label={`${activeSheet.name} cells`}>
          <thead><tr><th aria-label="Row numbers" />{COLS.map((col) => <th key={col}>{col}</th>)}</tr></thead>
          <tbody>{Array.from({ length: ROWS }, (_, rowIndex) => {
            const row = rowIndex + 1;
            return <tr key={row}><th scope="row">{row}</th>{COLS.map((col) => {
              const address = `${col}${row}`; const selected = address === selectedCell;
              return <td key={address} className={selected ? "is-selected" : ""}>
                <input aria-label={`${address}${selected ? ", selected" : ""}`} value={selected ? formula : evalCell(address, activeSheet.data)} onFocus={() => setSelectedCell(address)} onChange={(event) => setCell(address, event.target.value)} onPaste={pasteCells} onKeyDown={(event) => {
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
