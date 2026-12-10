"use client";

import { useMemo, useState } from "react";
import { analyzeWritingClarity } from "./writingClarityModel";
import "./studentUtilities.css";

const SAMPLE_ESSAY =
  "In order to understand cellular respiration, experiments were basically conducted by students over three days. Really significant temperature shifts were observed when glucose concentrations were increased very rapidly, which literally caused the yeast cultures to bubble at a noticeable rate throughout the entire laboratory period.";

export function WritingClarityUtility() {
  const [text, setText] = useState(SAMPLE_ESSAY);
  const report = useMemo(() => analyzeWritingClarity(text), [text]);

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-field">
        <span>Draft text (analyzed locally in your browser)</span>
        <textarea aria-label="Writing clarity input" rows={6} value={text} onChange={e => setText(e.target.value)} placeholder="Paste an essay, lab report, or cover letter…" />
      </label>

      <div className="utility-word-counts">
        <div><span>Reading ease</span><strong>{report.fleschReadingEase.toFixed(1)}</strong></div>
        <div><span>Grade level</span><strong>{report.fleschKincaidGrade.toFixed(1)}</strong></div>
        <div><span>Passive flags</span><strong>{report.passiveCount}</strong></div>
        <div><span>Hedges / filler</span><strong>{report.fillerCount}</strong></div>
      </div>

      <div className="utility-data-results">
        <div><span>Words / sentences</span><strong>{report.wordCount} words · {report.sentenceCount} sentences (avg {report.avgSentenceLength.toFixed(1)} w/s)</strong></div>
        <div><span>Long sentences (≥ 28 words)</span><strong>{report.longSentenceCount}</strong></div>
      </div>

      {report.wordCount > 0 && (
        <div className="utility-highlight-box" aria-label="Annotated clarity preview">
          {report.spans.map((span, i) =>
            span.kind ? (
              <mark key={i} className={span.kind === "passive" ? "is-warn" : undefined} title={span.note}>
                {span.text}
              </mark>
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
            {report.repeatedWords.map(item => (
              <span key={item.word} className="utility-chip">
                {item.word} ×{item.count}
              </span>
            ))}
          </div>
        </div>
      )}

      <small>Amber highlights show passive-voice constructions; accented highlights mark hedge or filler phrases.</small>
    </div>
  );
}
