"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { transformText, type TextTransform } from "./textToolsModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

export function TextToolsUtility() {
  const [text, setText] = useState("apple\nbanana\napple\ncherry");
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const [hasOutput, setHasOutput] = useState(false);
  const [previousInput,setPreviousInput] = useState<string | null>(null);
  const [ignoreCase, setIgnoreCase] = useState(true);
  const counts = useMemo(() => ({ chars: text.length, words: (text.match(/\S+/g) ?? []).length, lines: text ? text.split(/\r\n?|\n/).length : 0 }), [text]);
  const apply = (operation: TextTransform) => { setOutput(transformText(text, operation, ignoreCase)); setHasOutput(true); setCopied(false); };
  const download = () => {
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "transformed.txt"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="utility-chemistry text-tools-workspace">
      <div className="text-tools-metrics" aria-live="polite"><span>{counts.lines} lines</span><span>{counts.words} words</span><span>{counts.chars} characters</span></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(260px,100%),1fr))", gap: 12 }}>
      <label className="utility-chem-field"><span>Input text</span><textarea aria-label="Text transform input" rows={8} value={text} onChange={(e) => { setText(e.target.value); setPreviousInput(null); setHasOutput(false); setOutput(""); setCopied(false); }} spellCheck={false}/></label>
      <label className="utility-chem-field"><span>Transformed text</span><textarea aria-label="Transformed text" rows={8} value={output} readOnly spellCheck={false}/></label>
      </div>
      <div className="utility-chip-row" aria-label="Text transforms">
        <button type="button" className="utility-chip" onClick={() => apply("upper")}>UPPERCASE</button>
        <button type="button" className="utility-chip" onClick={() => apply("lower")}>lowercase</button>
        <button type="button" className="utility-chip" onClick={() => apply("sort")}>Natural sort</button>
        <button type="button" className="utility-chip" onClick={() => apply("deduplicate")}>Remove duplicates</button>
        <button type="button" className="utility-chip" onClick={() => apply("reverse-lines")}>Reverse lines</button>
        <button type="button" className="utility-chip" onClick={() => apply("trim")}>Trim line spaces</button>
        <button type="button" className="utility-chip" onClick={() => apply("remove-empty")}>Remove blank lines</button>
        <label className="utility-inline-check"><input type="checkbox" checked={ignoreCase} onChange={event => { setIgnoreCase(event.target.checked); setHasOutput(false); setOutput(""); }}/>Ignore case for sort/deduplicate</label>
      </div>
      <div className="utility-chip-row">
        <button type="button" className="utility-chip" disabled={!hasOutput} onClick={() => { setPreviousInput(text); setText(output); setHasOutput(false); setOutput(""); setCopied(false); }}>Replace input</button>
        <button type="button" className="utility-chip" disabled={previousInput === null} onClick={() => { if (previousInput === null) return; setText(previousInput); setPreviousInput(null); setOutput(""); setHasOutput(false); setCopied(false); }}>Undo replace</button>
        <button type="button" className="utility-chip" disabled={!hasOutput} onClick={download}><Download size={13}/> Download</button>
        <button
          type="button"
          className="utility-primary-button"
          style={{ minHeight: 30, padding: "0.25rem 0.65rem" }}
          onClick={async () => {
            try { await navigator.clipboard.writeText(output); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { /* Optional */ }
          }}
          disabled={!hasOutput}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
