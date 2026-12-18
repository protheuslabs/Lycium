"use client";

import "./utilityRefinement.css";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { analyzeWritingClarity, type ClaritySpan } from "./writingClarityModel";
import "./studentUtilities.css";

const SAMPLE_ESSAY =
  "In order to understand cellular respiration, experiments were basically conducted by students over three days. Really significant temperature shifts were observed when glucose concentrations were increased very rapidly, which literally caused the yeast cultures to bubble at a noticeable rate throughout the entire laboratory period.";

const TARGET_GRADES = [
  { label: "Grade 8 (General)", maxGrade: 8 },
  { label: "Grade 10 (Clear)", maxGrade: 10 },
  { label: "Grade 12 (Academic)", maxGrade: 12 },
  { label: "College (Technical)", maxGrade: 15 },
];

function withOffsets(spans: ClaritySpan[]) {
  let cursor = 0;
  return spans.map((span) => {
    const start = cursor;
    cursor += span.text.length;
    return { ...span, start, end: cursor };
  });
}

export function WritingClarityUtility() {
  const [text, setText] = useState(SAMPLE_ESSAY);
  const [targetGrade, setTargetGrade] = useState(10);
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => analyzeWritingClarity(text), [text]);
  const annotatedSpans = useMemo(() => withOffsets(report.spans), [report]);
  const meetsTarget = report.fleschKincaidGrade <= targetGrade;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const exportText = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "revised-draft.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="utility-chemistry utility-refined">
      <div className="utility-subgrid">
        <label className="utility-chem-field">
          <span>Target reading level</span>
          <select value={targetGrade} onChange={(e) => setTargetGrade(Number(e.target.value))}>
            {TARGET_GRADES.map((g) => (
              <option key={g.maxGrade} value={g.maxGrade}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <div className="utility-row-actions" style={{ alignItems: "flex-end" }}>
          <button type="button" className="utility-chip" onClick={() => void copyText()}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy text"}
          </button>
          <button type="button" className="utility-chip" onClick={exportText} disabled={!text.trim()}>
            <Download size={13} /> Export .txt
          </button>
        </div>
      </div>

      <label className="utility-chem-field">
        <span>Draft text (analyzed locally in your browser)</span>
        <textarea
          aria-label="Writing clarity input"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste an essay, lab report, or cover letter…"
        />
      </label>

      <UtilityCopyButton label="Copy readability report" text={text.trim() ? [
        `Reading ease: ${report.fleschReadingEase.toFixed(1)}`,
        `Grade level: ${report.fleschKincaidGrade.toFixed(1)}`,
        `Target grade: ${targetGrade}`, `Passive flags: ${report.passiveCount}`
      ].join("\n") : ""}/>
      <div className="utility-word-counts">
        <div><span>Reading time · 200 wpm</span><strong>{Math.ceil((text.match(/\S+/g) ?? []).length / 200)} min</strong></div>
        <div>
          <span>Reading ease</span>
          <strong>{report.fleschReadingEase.toFixed(1)}</strong>
        </div>
        <div>
          <span>Grade level</span>
          <strong style={{ color: meetsTarget ? "#16a34a" : "#d97706" }}>
            {report.fleschKincaidGrade.toFixed(1)} {meetsTarget ? "✓" : `(target ≤ ${targetGrade})`}
          </strong>
        </div>
        <div>
          <span>Passive flags</span>
          <strong>{report.passiveCount}</strong>
        </div>
        <div>
          <span>Hedges / filler</span>
          <strong>{report.fillerCount}</strong>
        </div>
      </div>

      <div className="utility-data-results">
        <div>
          <span>Words / sentences</span>
          <strong>
            {report.wordCount} words · {report.sentenceCount} sentences (avg {report.avgSentenceLength.toFixed(1)} w/s)
          </strong>
        </div>
        <div>
          <span>Long sentences (≥ 28 words)</span>
          <strong>{report.longSentenceCount}</strong>
        </div>
      </div>

      {report.wordCount > 0 && (
        <div className="utility-highlight-box" aria-label="Annotated clarity preview">
          {annotatedSpans.map((span, i) =>
            span.kind === "filler" ? (
              <button
                key={i}
                type="button"
                className="clarity-filler-action"
                title="Remove this exact phrase"
                aria-label={`Remove filler phrase: ${span.text}`}
                onClick={() => setText((curr) => {
                  const normalized = curr.replace(/\r\n?/g, "\n");
                  return `${normalized.slice(0, span.start)}${normalized.slice(span.end)}`.replace(/[ \t]{2,}/g, " ");
                })}
              >{span.text}</button>
            ) : span.kind ? (
              <mark key={i} className="is-warn" title={span.note}>{span.text}</mark>
            ) : (
              <span key={i}>{span.text}</span>
            ),
          )}
        </div>
      )}

      {report.repeatedWords.length > 0 && (
        <div className="utility-list-card">
          <strong style={{ fontSize: ".8rem" }}>Frequent words (3+ uses)</strong>
          <div className="utility-chip-row">
            {report.repeatedWords.map((item) => (
              <span key={item.word} className="utility-chip">
                {item.word} ×{item.count}
              </span>
            ))}
          </div>
        </div>
      )}

      <small>Amber highlights show passive-voice constructions; accented highlights mark hedge or filler phrases (click a filler highlight to remove it).</small>
    </div>
  );
}
