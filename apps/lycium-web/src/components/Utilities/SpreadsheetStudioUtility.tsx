"use client";

import React, { useState } from "react";

const COLS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const ROWS = 14;

type SheetData = Record<string, string>;

interface Sheet {
  id: string;
  name: string;
  data: SheetData;
}

function parseCellRef(ref: string): { col: number; row: number } | null {
  const m = ref.trim().toUpperCase().match(/^([A-H])(\d+)$/);
  if (!m) return null;
  const col = COLS.indexOf(m[1]);
  const row = parseInt(m[2], 10);
  if (col < 0 || row < 1 || row > ROWS) return null;
  return { col, row };
}

function evalCell(key: string, data: SheetData, seen = new Set<string>()): string {
  if (seen.has(key)) return "#CIRC!";
  const raw = data[key] ?? "";
  if (!raw.startsWith("=")) return raw;
  seen.add(key);

  const expr = raw.slice(1).trim();
  const fnMatch = expr.match(/^(SUM|AVG|MIN|MAX)\(([A-H]\d+):([A-H]\d+)\)$/i);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const a = parseCellRef(fnMatch[2]);
    const b = parseCellRef(fnMatch[3]);
    if (!a || !b) return "#REF!";
    const vals: number[] = [];
    for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++) {
      for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) {
        const v = parseFloat(evalCell(`${COLS[c]}${r}`, data, new Set(seen)));
        if (!Number.isNaN(v)) vals.push(v);
      }
    }
    if (vals.length === 0) return "0";
    if (fn === "SUM") return String(vals.reduce((s, x) => s + x, 0));
    if (fn === "AVG") return (vals.reduce((s, x) => s + x, 0) / vals.length).toFixed(2);
    if (fn === "MIN") return String(Math.min(...vals));
    if (fn === "MAX") return String(Math.max(...vals));
  }

  try {
    const replaced = expr.replace(/\b([A-H]\d+)\b/gi, (m) => {
      const v = parseFloat(evalCell(m.toUpperCase(), data, new Set(seen)));
      return Number.isNaN(v) ? "0" : String(v);
    });
    if (/[^0-9+\-*/().\s]/.test(replaced)) return "#ERR";
    const res = Function(`"use strict"; return (${replaced})`)();
    return String(res);
  } catch {
    return "#ERR";
  }
}

export function SpreadsheetStudioUtility() {
  const [sheets, setSheets] = useState<Sheet[]>([
    {
      id: "s1",
      name: "Sheet 1",
      data: { A1: "Item", B1: "Cost", A2: "Books", B2: "120", A3: "Lab Kit", B3: "85", A4: "Total", B4: "=SUM(B2:B3)" },
    },
  ]);
  const [activeSheetId, setActiveSheetId] = useState("s1");
  const [selectedCell, setSelectedCell] = useState("A1");

  const activeSheet = sheets.find((s) => s.id === activeSheetId) ?? sheets[0];
  const setCell = (key: string, val: string) => {
    setSheets((prev) => prev.map((s) => (s.id === activeSheet.id ? { ...s, data: { ...s.data, [key]: val } } : s)));
  };

  const addSheet = () => {
    const id = `s${Date.now()}`;
    setSheets((prev) => [...prev, { id, name: `Sheet ${prev.length + 1}`, data: {} }]);
    setActiveSheetId(id);
  };

  const exportCsv = () => {
    const lines = Array.from({ length: ROWS }, (_, rIdx) => {
      const r = rIdx + 1;
      return COLS.map((c) => `"${evalCell(`${c}${r}`, activeSheet.data).replace(/"/g, '""')}"`).join(",");
    }).join("\n");
    const url = URL.createObjectURL(new Blob([lines], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeSheet.name.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-2.5 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center gap-2 flex-1">
          <span className="rounded bg-neutral-100 px-2 py-1 font-mono text-xs font-semibold dark:bg-neutral-800">{selectedCell}</span>
          <input
            type="text"
            value={activeSheet.data[selectedCell] ?? ""}
            onChange={(e) => setCell(selectedCell, e.target.value)}
            placeholder="Value or formula (e.g. =SUM(B2:B3))"
            className="flex-1 rounded border border-neutral-300 bg-neutral-50 px-2.5 py-1 font-mono text-xs dark:border-neutral-700 dark:bg-neutral-800"
          />
        </div>
        <button type="button" onClick={exportCsv} className="rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium dark:border-neutral-700">
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-neutral-50 dark:bg-neutral-950">
              <th className="w-10 border border-neutral-200 p-1.5 text-center text-neutral-500 dark:border-neutral-800" />
              {COLS.map((c) => (
                <th key={c} className="min-w-[90px] border border-neutral-200 p-1.5 text-center font-semibold dark:border-neutral-800">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, rIdx) => {
              const r = rIdx + 1;
              return (
                <tr key={r}>
                  <td className="border border-neutral-200 bg-neutral-50 p-1 text-center font-mono text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950">{r}</td>
                  {COLS.map((c) => {
                    const key = `${c}${r}`;
                    const isSelected = selectedCell === key;
                    return (
                      <td
                        key={key}
                        onClick={() => setSelectedCell(key)}
                        className={`border border-neutral-200 p-0 dark:border-neutral-800 ${isSelected ? "ring-2 ring-inset ring-blue-500" : ""}`}
                      >
                        <input
                          type="text"
                          value={isSelected ? activeSheet.data[key] ?? "" : evalCell(key, activeSheet.data)}
                          onFocus={() => setSelectedCell(key)}
                          onChange={(e) => setCell(key, e.target.value)}
                          className="w-full bg-transparent px-2 py-1.5 font-mono text-xs outline-none"
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-1.5">
        {sheets.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveSheetId(s.id)}
            className={`rounded-lg px-3 py-1 text-xs font-medium ${activeSheet.id === s.id ? "bg-blue-600 text-white" : "border border-neutral-300 dark:border-neutral-700"}`}
          >
            {s.name}
          </button>
        ))}
        <button type="button" onClick={addSheet} className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs dark:border-neutral-700">
          + Sheet
        </button>
      </div>
    </div>
  );
}
