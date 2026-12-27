"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Minus, Plus } from "lucide-react";
import { parseDelimitedTable, renderMarkdownTable, type MarkdownAlignment } from "./markdownTableModel";
import "./studentUtilities.css";
import "./markdownTable.css";

const STORAGE_KEY = "lycium-markdown-table-v1";

export function MarkdownTableUtility() {
  const [headers, setHeaders] = useState(["Column 1", "Column 2", "Column 3"]);
  const [rows, setRows] = useState([
    ["Value A", "Value B", "Value C"],
    ["Value D", "Value E", "Value F"],
  ]);
  const [copied, setCopied] = useState(false);
  const [alignment, setAlignment] = useState<MarkdownAlignment[]>(["left", "left", "left"]);
  const [paste, setPaste] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as { headers?: string[]; rows?: string[][]; alignment?: MarkdownAlignment[] } | null;
      if (saved?.headers?.length && Array.isArray(saved.rows)) {
        setHeaders(saved.headers);
        setRows(saved.rows);
        setAlignment(saved.headers.map((_, index) => saved.alignment?.[index] ?? "left"));
      }
    } catch { /* Keep the sample table when saved state is unreadable. */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ headers, rows, alignment }));
  }, [alignment, headers, hydrated, rows]);

  const md = renderMarkdownTable(headers, rows, alignment);

  const importPaste = () => {
    try {
      const table = parseDelimitedTable(paste);
      setHeaders(table.headers);
      setRows(table.rows.length ? table.rows : [table.headers.map(() => "")]);
      setAlignment(table.headers.map(() => "left"));
      setPasteError("");
    } catch (error) {
      setPasteError(error instanceof Error ? error.message : "Could not read that table.");
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "table.md";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="utility-chemistry markdown-table-workspace">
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

      <label className="utility-chem-field"><span>Paste CSV or TSV</span><textarea aria-label="Paste CSV or TSV" rows={3} value={paste} onChange={event => setPaste(event.target.value)} placeholder="Name,Score&#10;Ada,9" /></label>
      <div className="utility-row-actions">
        <button type="button" className="utility-chip" onClick={importPaste}>Import pasted table</button>
        {pasteError && <span role="alert">{pasteError}</span>}
      </div>
      <textarea readOnly rows={5} aria-label="Markdown table output" value={md} style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.82rem" }} />
      <div className="utility-row-actions">
        <button
          type="button"
          className="utility-primary-button"
          onClick={async () => {
            try { await navigator.clipboard.writeText(md); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { /* Optional */ }
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied Markdown" : "Copy Markdown"}
        </button>
        <button type="button" className="utility-chip" onClick={download}><Download size={13} /> Download .md</button>
      </div>
    </div>
  );
}
