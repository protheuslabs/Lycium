"use client";

import { Download } from "lucide-react";
import { UtilityCopyButton } from "./UtilityCopyButton";
import "./utilitySnapshot.css";

export function UtilitySnapshot({ title, lines }: { title: string; lines: string[] }) {
  const text = [title, ...lines].join("\n");
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <details className="utility-snapshot">
    <summary>{title}<span> · {lines.length} {lines.length === 1 ? "line" : "lines"}</span></summary>
    <div className="utility-snapshot-body">
      {lines.length ? <ul>{lines.map((line, index) => <li key={index}>{line}</li>)}</ul> : <p>Nothing to summarize yet.</p>}
      <div className="utility-row-actions">
        <UtilityCopyButton label="Copy summary" text={lines.length ? text : ""}/>
        <button type="button" className="utility-chip" disabled={!lines.length} onClick={download}><Download size={13}/> Download summary</button>
      </div>
    </div>
  </details>;
}
