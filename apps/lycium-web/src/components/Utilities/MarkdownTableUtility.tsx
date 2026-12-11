"use client";

import { useState } from "react";
import { Check, Copy, Plus } from "lucide-react";
import "./studentUtilities.css";

export function MarkdownTableUtility() {
  const [headers, setHeaders] = useState(["Column 1", "Column 2", "Column 3"]);
  const [rows, setRows] = useState([
    ["Value A", "Value B", "Value C"],
    ["Value D", "Value E", "Value F"],
  ]);
  const [copied, setCopied] = useState(false);

  const md = [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${headers.map((_, i) => r[i] ?? "").join(" | ")} |`),
  ].join("\n");

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions">
        <button type="button" className="utility-chip" onClick={() => setHeaders((h) => [...h, `Column ${h.length + 1}`])}>
          <Plus size={13} /> Column
        </button>
        <button type="button" className="utility-chip" onClick={() => setRows((r) => [...r, headers.map(() => "")])}>
          <Plus size={13} /> Row
        </button>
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
