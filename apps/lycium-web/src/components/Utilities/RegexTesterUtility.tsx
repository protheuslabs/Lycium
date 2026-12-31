"use client";

import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { REGEX_PRESETS, type RegexAnalysis, type RegexFlag } from "./regexUtilityModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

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
  const [copiedMatch, setCopiedMatch] = useState(false);
  const [copiedGroups, setCopiedGroups] = useState(false);
  const [replacement, setReplacement] = useState("$1");
  const [replaced, setReplaced] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lycium-regex-tester-v1") || "null") as { pattern?: string; flags?: RegexFlag[]; sampleText?: string; replacement?: string } | null;
      if (saved?.pattern) setPattern(saved.pattern);
      if (saved?.flags) setFlags(saved.flags);
      if (typeof saved?.sampleText === "string") setSampleText(saved.sampleText);
      if (typeof saved?.replacement === "string") setReplacement(saved.replacement);
    } catch { /* Keep the preset when saved state is unreadable. */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("lycium-regex-tester-v1", JSON.stringify({ pattern, flags, sampleText, replacement }));
  }, [flags, hydrated, pattern, replacement, sampleText]);

  const [result, setResult] = useState<{ pattern: string; flags: string; text: string; analysis: RegexAnalysis } | null>(null);
  const flagKey = flags.join("");
  const analysis = result && result.pattern === pattern && result.flags === flagKey && result.text === sampleText ? result.analysis : null;
  useEffect(() => {
    let worker: Worker | undefined;
    let deadline: number | undefined;
    const finish = (value: RegexAnalysis) => {
      window.clearTimeout(deadline);
      worker?.terminate();
      setResult({ pattern, flags: flagKey, text: sampleText, analysis: value });
    };
    const start = window.setTimeout(() => {
      if (sampleText.length > 100_000 || pattern.length > 10_000) {
        finish({ valid: false, error: "Keep test text under 100,000 characters and patterns under 10,000.", tokens: [] }); return;
      }
      try {
        worker = new Worker(new URL("./regexEvaluation.worker.ts", import.meta.url));
        worker.onmessage = (event: MessageEvent<{ analysis: RegexAnalysis; replaced?: { ok: true; text: string } | { ok: false; error: string } }>) => {
          setReplaced(event.data.replaced?.ok ? event.data.replaced.text : "");
          finish(event.data.analysis);
        };
        worker.onerror = () => finish({ valid: false, error: "Regex evaluation could not start.", tokens: [] });
        deadline = window.setTimeout(() => finish({ valid: false, error: "Pattern evaluation timed out. Simplify the expression or shorten the test text.", tokens: [] }), 1000);
        worker.postMessage({ pattern, flags, text: sampleText, replacement });
      } catch { finish({ valid: false, error: "Regex evaluation is unavailable in this browser.", tokens: [] }); }
    }, 150);
    return () => { window.clearTimeout(start); window.clearTimeout(deadline); worker?.terminate(); };
  }, [pattern, flags, flagKey, sampleText, replacement]);

  const toggleFlag = (flag: RegexFlag) => {
    setFlags(current => (current.includes(flag) ? current.filter(item => item !== flag) : [...current, flag]));
  };

  const copyGroups = async () => {
    if (!analysis?.valid) return;
    try { await navigator.clipboard.writeText(JSON.stringify(analysis.matches.map(({ text, groups, namedGroups }) => ({ text, groups, namedGroups })), null, 2)); setCopiedGroups(true); window.setTimeout(() => setCopiedGroups(false), 1200); }
    catch { setCopiedGroups(false); }
  };
  const copyMatches = async () => {
    if (!analysis?.valid) return;
    try { await navigator.clipboard.writeText(analysis.matches.map(match => match.text).join("\n")); setCopiedMatch(true); window.setTimeout(() => setCopiedMatch(false), 1200); }
    catch { setCopiedMatch(false); }
  };

  return (
    <div className="utility-chemistry regex-tester-workspace">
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

      <div className="utility-chip-row regex-flag-row" role="group" aria-label="Regex flags">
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

      <label className="utility-chem-field">
        <span>Replacement, using $1 or named groups</span>
        <input aria-label="Regex replacement" value={replacement} onChange={e => setReplacement(e.target.value)} />
      </label>
      {analysis?.valid && <label className="utility-chem-field"><span>Replacement preview</span><textarea aria-label="Regex replacement preview" rows={3} readOnly value={replaced} /></label>}

      {!analysis ? <p role="status">Evaluating expression…</p> : !analysis.valid ? (
        <p role="alert">{analysis.error}</p>
      ) : (
        <>
          <div className="utility-data-results">
            <div>
              <span>Matches {analysis.truncated ? "(first 250)" : "found"}</span>
              <strong><output aria-live="polite">{analysis.matches.length}{analysis.truncated ? "+" : ""}</output></strong>
            </div>
            <button type="button" className="utility-chip" disabled={!analysis.matches.length} onClick={() => void copyGroups()}>{copiedGroups ? "Copied captures" : "Copy captures JSON"}</button>
            <button type="button" className="utility-chip" onClick={() => void copyMatches()} disabled={!analysis.matches.length}><Copy size={13}/>{copiedMatch ? "Copied" : "Copy matches"}</button>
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
                      <td>{m.groups.length || Object.keys(m.namedGroups).length ? <div className="regex-capture-groups">{m.groups.map((g, gi) => <span key={`g${gi}`}><code>${gi + 1}</code><code>{g || "(empty)"}</code></span>)}{Object.entries(m.namedGroups).map(([name, value]) => <span key={name}><code>{name}</code><code>{value || "(empty)"}</code></span>)}</div> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {analysis && analysis.tokens.length > 0 && (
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
