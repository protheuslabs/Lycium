"use client";

import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { nextCronOccurrences, parseCronExpression } from "./cronBuilderModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

const PRESETS = [
  { label: "Every 5 min", expr: "*/5 * * * *" },
  { label: "Hourly", expr: "0 * * * *" },
  { label: "Daily 9 AM", expr: "0 9 * * *" },
  { label: "Weekdays 9 AM", expr: "0 9 * * 1-5" },
];

export function CronBuilderUtility() {
  const [fields, setFields] = useState(["0", "9", "*", "*", "1-5"]);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedRun, setCopiedRun] = useState<number | null>(null);
  const [count, setCount] = useState(3);
  const [utc, setUtc] = useState(false);
  const [reference, setReference] = useState(() => new Date());

  const expr = fields.join(" ");
  const schedule = useMemo(() => { try { return { times: nextCronOccurrences(expr, reference, count, utc), error: "" }; } catch (cause) { return { times: [], error: cause instanceof Error ? cause.message : "Invalid cron expression." }; } }, [expr, count, reference, utc]);
  const updateField = (index: number, value: string) => setFields(current => current.map((field, i) => i === index ? value : field));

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
              setFields([a!, b!, c!, d!, e!]);
            }}
            aria-pressed={expr === p.expr}
          >
            {p.label}
          </button>
        ))}
      </div>

      <form className="utility-row-actions" onSubmit={event => {
        event.preventDefault();
        try {
          parseCronExpression(importText);
          setFields(importText.trim().split(/\s+/)); setImportText(""); setImportError("");
        } catch (cause) { setImportError(cause instanceof Error ? cause.message : "Invalid expression."); }
      }}>
        <label className="utility-chem-field"><span>Load cron expression</span><input value={importText} onChange={event => { setImportText(event.target.value); setImportError(""); }} placeholder="0 9 * * MON-FRI" /></label>
        <button type="submit" className="utility-chip" disabled={!importText.trim()}>Load expression</button>
      </form>
      {importError && <p role="alert">{importError}</p>}
      <div className="utility-subgrid cron-fields">
        {(["Minute (0–59)", "Hour (0–23)", "Day of month (1–31)", "Month (1–12)", "Day of week (0–7; 0/7 = Sunday)"] as const).map((label, index) => <label key={label} className="utility-chem-field"><span>{label}</span><input aria-label={label} value={fields[index]} onChange={event => updateField(index, event.target.value)} /></label>)}
      </div>

      <div className="utility-row-actions cron-expression-row">
        <code aria-label="Cron expression">{expr}</code>
        <button
          type="button"
          className="utility-primary-button"
          disabled={!!schedule.error}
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
      {schedule.error ? <p className="utility-verdict is-fail" role="alert">{schedule.error}</p> : <section className="cron-next-runs" aria-label="Next scheduled runs">
        <div className="utility-row-actions"><strong>Next runs</strong><button type="button" className="utility-chip" aria-pressed={utc} onClick={() => setUtc(v => !v)}>{utc ? "UTC" : "Local"}</button><button type="button" className="utility-chip" onClick={() => setReference(new Date())}>Refresh</button><label>Show <select value={count} onChange={event => setCount(Number(event.target.value))}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label></div>
        {schedule.times.length ? <ol>{schedule.times.map((time, index) => <li key={index}><time dateTime={time.toISOString()}>{utc ? time.toISOString().replace("T", " ").slice(0, 19) + " UTC" : time.toLocaleString()}</time> <button type="button" className="utility-chip" aria-label={`Copy run ${index + 1} as ISO`} onClick={() => void navigator.clipboard.writeText(time.toISOString()).then(() => { setCopiedRun(index); window.setTimeout(() => setCopiedRun(null), 1400); }).catch(() => setCopiedRun(null))}>{copiedRun === index ? "Copied" : "Copy ISO"}</button></li>)}</ol> : <p>No matching run time found in the next five years.</p>}
        <small>Schedule timezone: {utc ? "UTC" : Intl.DateTimeFormat().resolvedOptions().timeZone}. {utc ? "UTC has no daylight-saving transitions." : "Daylight-saving transitions follow local calendar behavior."} Standard cron day-of-month and day-of-week rules match either field when both are restricted.</small>
      </section>}
      <small>Supports numeric values, comma lists, ascending ranges, *, and /step across the standard five fields. Month and weekday three-letter names are supported; macros and seconds are not supported.</small>
    </div>
  );
}
