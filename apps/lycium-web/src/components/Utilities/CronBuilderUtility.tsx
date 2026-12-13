"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import "./studentUtilities.css";

const PRESETS = [
  { label: "Every 5 min", expr: "*/5 * * * *" },
  { label: "Hourly", expr: "0 * * * *" },
  { label: "Daily 9 AM", expr: "0 9 * * *" },
  { label: "Weekdays 9 AM", expr: "0 9 * * 1-5" },
];

export function CronBuilderUtility() {
  const [min, setMin] = useState("0");
  const [hour, setHour] = useState("9");
  const [dom, setDom] = useState("*");
  const [mon, setMon] = useState("*");
  const [dow, setDow] = useState("1-5");
  const [copied, setCopied] = useState(false);

  const expr = `${min} ${hour} ${dom} ${mon} ${dow}`;

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="utility-chip"
            onClick={() => {
              const [a, b, c, d, e] = p.expr.split(" ");
              setMin(a!); setHour(b!); setDom(c!); setMon(d!); setDow(e!);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Minute</span><input value={min} onChange={(e) => setMin(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Hour</span><input value={hour} onChange={(e) => setHour(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Day (Month)</span><input value={dom} onChange={(e) => setDom(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Month</span><input value={mon} onChange={(e) => setMon(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Day (Week)</span><input value={dow} onChange={(e) => setDow(e.target.value)} /></label>
      </div>

      <div className="utility-row-actions">
        <input readOnly aria-label="Cron expression" value={expr} style={{ flex: 1, fontFamily: "var(--lycium-font-mono, monospace)", fontWeight: 600 }} />
        <button
          type="button"
          className="utility-primary-button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(expr);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            } catch { setCopied(false); }
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
