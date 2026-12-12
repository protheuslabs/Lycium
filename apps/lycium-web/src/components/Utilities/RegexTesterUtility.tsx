"use client";

import { useMemo, useState } from "react";
import { evaluateRegex, REGEX_PRESETS, type RegexFlag } from "./regexUtilityModel";
import "./studentUtilities.css";

const ALL_FLAGS: { flag: RegexFlag; label: string }[] = [
  { flag: "g", label: "g (global)" },
  { flag: "i", label: "i (ignore case)" },
  { flag: "m", label: "m (multiline)" },
  { flag: "s", label: "s (dotAll)" },
  { flag: "u", label: "u (unicode)" },
];

export function RegexTesterUtility() {
  const [pattern, setPattern] = useState(REGEX_PRESETS[0]!.pattern);
  const [flags, setFlags] = useState<RegexFlag[]>(REGEX_PRESETS[0]!.flags);
  const [sampleText, setSampleText] = useState(REGEX_PRESETS[0]!.sample);

  const analysis = useMemo(() => evaluateRegex(pattern, flags, sampleText), [pattern, flags, sampleText]);

  const toggleFlag = (flag: RegexFlag) => {
    setFlags(current => (current.includes(flag) ? current.filter(item => item !== flag) : [...current, flag]));
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row" aria-label="Regex student presets">
        {REGEX_PRESETS.map(preset => (
          <button
            key={preset.id}
            type="button"
            className="utility-chip"
            aria-pressed={pattern === preset.pattern}
            onClick={() => {
              setPattern(preset.pattern);
              setFlags([...preset.flags]);
              setSampleText(preset.sample);
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <label className="utility-chem-field">
        <span>Regular expression pattern</span>
        <input aria-label="Regex pattern" value={pattern} onChange={e => setPattern(e.target.value)} placeholder="e.g. ([A-Z]{2,4})\s*(\d{3})" />
      </label>

      <div className="utility-chip-row" role="group" aria-label="Regex flags">
        {ALL_FLAGS.map(item => (
          <button key={item.flag} type="button" className="utility-chip" aria-pressed={flags.includes(item.flag)} onClick={() => toggleFlag(item.flag)}>
            {item.label}
          </button>
        ))}
      </div>

      <label className="utility-chem-field">
        <span>Test text</span>
        <textarea aria-label="Regex test text" rows={4} value={sampleText} onChange={e => setSampleText(e.target.value)} />
      </label>

      {!analysis.valid ? (
        <p role="alert">{analysis.error}</p>
      ) : (
        <>
          <div className="utility-data-results">
            <div>
              <span>Matches found</span>
              <strong><output aria-live="polite">{analysis.matches.length}{analysis.truncated ? "+" : ""}</output></strong>
            </div>
          </div>

          <div className="utility-highlight-box" aria-label="Highlighted matches">
            {analysis.segments.map((seg, i) => (seg.matched ? <mark key={i}>{seg.text}</mark> : <span key={i}>{seg.text}</span>))}
          </div>

          {analysis.matches.length > 0 && (
            <div className="utility-table-scroll">
              <table className="utility-table-compact">
                <thead>
                  <tr><th>#</th><th>Match</th><th>Range</th><th>Capture groups</th></tr>
                </thead>
                <tbody>
                  {analysis.matches.slice(0, 25).map((m, idx) => (
                    <tr key={`${m.index}-${idx}`}>
                      <td>{idx + 1}</td>
                      <td><code>{m.text || "(empty)"}</code></td>
                      <td>{m.index}..{m.end}</td>
                      <td>{m.groups.length ? m.groups.map((g, gi) => `$${gi + 1}: "${g}"`).join(", ") : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {analysis.tokens.length > 0 && (
        <div className="utility-list-card">
          <strong style={{ fontSize: ".8rem" }}>Plain-English breakdown</strong>
          {analysis.tokens.map((item, idx) => (
            <div key={idx} className="utility-list-row">
              <code>{item.token}</code>
              <span>{item.meaning}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
