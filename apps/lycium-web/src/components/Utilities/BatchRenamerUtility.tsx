"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";
import "./studentUtilities.css";

export function BatchRenamerUtility() {
  const [files, setFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState("study-");
  const [find, setFind] = useState(" ");
  const [replaceWith, setReplaceWith] = useState("-");

  const renamed = files.map((f, idx) => {
    const ext = f.name.includes(".") ? f.name.slice(f.name.lastIndexOf(".")) : "";
    const base = f.name.includes(".") ? f.name.slice(0, f.name.lastIndexOf(".")) : f.name;
    const nextBase = `${prefix}${find ? base.split(find).join(replaceWith) : base}-${idx + 1}`;
    return { file: f, nextName: `${nextBase}${ext}` };
  });

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
        <Upload size={15} /> Select files
        <input type="file" multiple hidden onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
      </label>

      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Prefix</span><input value={prefix} onChange={(e) => setPrefix(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Find</span><input value={find} onChange={(e) => setFind(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Replace with</span><input value={replaceWith} onChange={(e) => setReplaceWith(e.target.value)} /></label>
      </div>

      {renamed.length > 0 && (
        <div className="utility-list-card">
          {renamed.map((r, i) => (
            <div key={i} className="utility-list-row">
              <span style={{ flex: 1, fontSize: "0.8rem" }}>{r.file.name} → <strong>{r.nextName}</strong></span>
              <button
                type="button"
                className="utility-chip"
                onClick={() => {
                  const url = URL.createObjectURL(r.file);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = r.nextName;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download size={12} /> Save
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
