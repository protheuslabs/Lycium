"use client";

import { useState } from "react";
import { Check, Copy, Minus, Plus } from "lucide-react";
import { importMarkdownTable, renderMarkdownTable, type MarkdownTable } from "./markdownTableModel";
import "./studentUtilities.css";

export function MarkdownTableUtility() {
  const [headers, setHeaders] = useState(["Column 1", "Column 2", "Column 3"]);
  const [rows, setRows] = useState([
    ["Value A", "Value B", "Value C"],
    ["Value D", "Value E", "Value F"],
  ]);
  const [copied, setCopied] = useState(false);
  const [alignment, setAlignment] = useState<Array<"left" | "center" | "right">>(["left", "left", "left"]);
  const [pasteText, setPasteText] = useState("");
  const [delimiter, setDelimiter] = useState<"," | "\t">("\t");
  const [importError, setImportError] = useState("");
  const [previous, setPrevious] = useState<MarkdownTable | null>(null);
  const replaceTable = (table: MarkdownTable) => {
    setPrevious({ headers, rows, alignment });
    setHeaders(table.headers); setRows(table.rows); setAlignment(table.alignment);
  };
  const undoTable = () => {
    if (!previous) return;
    setHeaders(previous.headers); setRows(previous.rows); setAlignment(previous.alignment);
    setPrevious(null);
  };
  const clearUndo = () => setPrevious(null);
  const md = renderMarkdownTable({ headers, rows, alignment });

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions">
        <button type="button" className="utility-chip" onClick={() => { clearUndo(); setHeaders((h) => [...h, `Column ${h.length + 1}`]); setAlignment((a) => [...a, "left"]); setRows(r => r.map(row => [...row, ""])); }}>
          <Plus size={13} /> Column
        </button>
        <button type="button" className="utility-chip" onClick={() => { clearUndo(); setRows((r) => [...r, headers.map(() => "")]); }}>
          <Plus size={13} /> Row
        </button>
        <button type="button" className="utility-chip" disabled={headers.length <= 1} aria-label="Remove last column" onClick={() => replaceTable({headers: headers.slice(0, -1), alignment: alignment.slice(0, -1), rows: rows.map(row => row.slice(0, -1))})}><Minus size={13}/> Column</button>
        <button type="button" className="utility-chip" disabled={!rows.length} aria-label="Remove last row" onClick={() => replaceTable({headers, alignment, rows: rows.slice(0, -1)})}><Minus size={13}/> Row</button>
        <button type="button" className="utility-chip" disabled={!rows.length} onClick={() => {
          const transposed = headers.map((header, i) => [header, ...rows.map(row => row[i] ?? "")]);
          replaceTable({headers: transposed[0]!, rows: transposed.slice(1), alignment: transposed[0]!.map(() => "left")});
        }}>Transpose</button>
        <button type="button" className="utility-chip" disabled={!previous} onClick={undoTable}>Undo table change</button>
      </div>

      <details>
        <summary>Paste spreadsheet or CSV data</summary>
        <label className="utility-chem-field">
          <span>Paste data (first row is headers)</span>
          <textarea rows={4} value={pasteText} onChange={event => { setPasteText(event.target.value); setImportError(""); }} />
        </label>
        <div className="utility-row-actions">
          <label className="utility-chem-field"><span>Separator</span><select value={delimiter} onChange={event => { setDelimiter(event.target.value as "," | "\t"); setImportError(""); }}><option value={"\t"}>Tab</option><option value=",">Comma</option></select></label>
          <button type="button" className="utility-chip" disabled={!pasteText.trim()} onClick={() => { try { replaceTable(importMarkdownTable(pasteText, delimiter)); setImportError(""); } catch (error) { setImportError(error instanceof Error ? error.message : "Invalid table data."); } }}>Replace table</button>
        </div>
        {importError && <p role="alert">{importError}</p>}
      </details>
      <div className="utility-table-wrap" style={{overflowX:"auto"}}>
        <table>
          <thead>
            <tr>
              {headers.map((h, ci) => (
                <th key={ci}>
                  <textarea rows={1} style={{minWidth: "8rem", width: "100%", resize:"vertical"}}
                    aria-label={`Header ${ci + 1}`}
                    value={h}
                    onChange={(e) => { clearUndo(); setHeaders((curr) => curr.map((v, i) => (i === ci ? e.target.value : v))); }}
                  />
                  <select aria-label={`Column ${ci + 1} alignment`} value={alignment[ci] ?? "left"} onChange={e => { const value = e.target.value as "left" | "center" | "right"; clearUndo(); setAlignment(a => a.map((v, i) => i === ci ? value : v)); }}>
                    <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                  </select>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri}>
                {headers.map((_, ci) => (
                  <td key={ci}>
                    <textarea rows={1} style={{minWidth: "8rem", width: "100%", resize:"vertical"}}
                      aria-label={`Row ${ri + 1} Col ${ci + 1}`}
                      value={r[ci] ?? ""}
                      onChange={(e) => { clearUndo();
                        setRows((curr) =>
                          curr.map((row, rIdx) => (rIdx === ri ? headers.map((__, cIdx) => (cIdx === ci ? e.target.value : row[cIdx] ?? "")) : row)),
                        );
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <textarea readOnly rows={5} aria-label="Markdown table output" value={md} style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.82rem" }} />
      <button
        type="button"
        className="utility-primary-button"
        onClick={async () => {
          try { await navigator.clipboard.writeText(md); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { /* Optional */ }
        }}
      >
        {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied Markdown" : "Copy Markdown"}
      </button>
    </div>
  );
}
