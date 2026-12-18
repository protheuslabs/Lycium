"use client";

import "./utilityRefinement.css";

import { useState } from "react";
import { Check, Copy, Minus, Plus } from "lucide-react";
import "./studentUtilities.css";
import { parseTabSeparatedTable } from "./markdownTableModel";

export function MarkdownTableUtility() {
  const [headers, setHeaders] = useState(["Column 1", "Column 2", "Column 3"]);
  const [rows, setRows] = useState([
    ["Value A", "Value B", "Value C"],
    ["Value D", "Value E", "Value F"],
  ]);
  const [tsv, setTsv] = useState("");
  const [importError, setImportError] = useState("");
  const [copied, setCopied] = useState(false);
  const [alignment, setAlignment] = useState<Array<"left" | "center" | "right">>(["left", "left", "left"]);
  const escapeCell = (value: string) => value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");

  const md = [
    `| ${headers.map(escapeCell).join(" | ")} |`,
    `| ${headers.map((_, i) => alignment[i] === "center" ? ":---:" : alignment[i] === "right" ? "---:" : ":---").join(" | ")} |`,
    ...rows.map((r) => `| ${headers.map((_, i) => escapeCell(r[i] ?? "")).join(" | ")} |`),
  ].join("\n");

  return (
    <div className="utility-chemistry utility-refined">
      <details className="utility-list-card"><summary>Import tab-separated cells</summary>
        <textarea aria-label="Tab-separated table" rows={3} value={tsv} onChange={event => setTsv(event.target.value)}/>
        <button type="button" className="utility-chip" disabled={!tsv.trim()} onClick={() => {
          try {
            const cells = parseTabSeparatedTable(tsv);
            setHeaders(cells[0]!); setRows(cells.slice(1)); setAlignment(cells[0]!.map(() => "left")); setImportError("");
          } catch (cause) { setImportError(cause instanceof Error ? cause.message : "Invalid table."); }
        }}>Replace table</button>{importError && <p role="alert">{importError}</p>}
      </details>
      <div className="utility-row-actions">
        <button type="button" className="utility-chip" onClick={() => { setHeaders((h) => [...h, `Column ${h.length + 1}`]); setAlignment((a) => [...a, "left"]); setRows(r => r.map(row => [...row, ""])); }}>
          <Plus size={13} /> Column
        </button>
        <button type="button" className="utility-chip" onClick={() => setRows((r) => [...r, headers.map(() => "")])}>
          <Plus size={13} /> Row
        </button>
        <button type="button" className="utility-chip" disabled={headers.length <= 1} onClick={() => { setHeaders(h => h.slice(0, -1)); setAlignment(a => a.slice(0, -1)); setRows(r => r.map(row => row.slice(0, -1))); }}><Minus size={13}/> Column</button>
        <button type="button" className="utility-chip" disabled={!rows.length} onClick={() => setRows(r => r.slice(0, -1))}><Minus size={13}/> Row</button>
        <button type="button" className="utility-chip" disabled={!rows.length} onClick={() => {
          const transposed = headers.map((header, i) => [header, ...rows.map(row => row[i] ?? "")]);
          setHeaders(transposed[0]!); setRows(transposed.slice(1)); setAlignment(transposed[0]!.map(() => "left"));
        }}>Transpose</button>
      </div>

      <div className="utility-table-wrap">
        <table>
          <thead>
            <tr>
              {headers.map((h, ci) => (
                <th key={ci}>
                  <input
                    aria-label={`Header ${ci + 1}`}
                    value={h}
                    onChange={(e) => setHeaders((curr) => curr.map((v, i) => (i === ci ? e.target.value : v)))}
                  />
                  <select aria-label={`Column ${ci + 1} alignment`} value={alignment[ci] ?? "left"} onChange={e => { const value = e.target.value as "left" | "center" | "right"; setAlignment(a => a.map((v, i) => i === ci ? value : v)); }}>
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
                    <input
                      aria-label={`Row ${ri + 1} Col ${ci + 1}`}
                      value={r[ci] ?? ""}
                      onChange={(e) =>
                        setRows((curr) =>
                          curr.map((row, rIdx) => (rIdx === ri ? headers.map((__, cIdx) => (cIdx === ci ? e.target.value : row[cIdx] ?? "")) : row)),
                        )
                      }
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
