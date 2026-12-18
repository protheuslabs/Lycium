"use client";

import { Download } from "lucide-react";
import { writeCsv } from "./csvJsonModel";

/** Quote CSV fields and neutralize spreadsheet formula prefixes in user-provided labels. */
export function safeUtilityCsv(rows: readonly (readonly string[])[]): string {
  return writeCsv(rows.map(row => row.map(value => /^\s*[=+\-@]/.test(value) ? "'" + value : value)));
}

export function UtilityDownloadButton({ label, filename, text, type = "text/plain;charset=utf-8" }: {
  label: string; filename: string; text: string; type?: string;
}) {
  return <button type="button" className="utility-chip" disabled={!text} onClick={() => {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement("a");
    link.href = url; link.download = filename; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}><Download size={13}/> {label}</button>;
}
