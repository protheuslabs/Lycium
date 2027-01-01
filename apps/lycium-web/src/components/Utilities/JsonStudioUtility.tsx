"use client";

import { useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Check, Copy, Download, FileUp, Minimize2, Search, Sparkles } from "lucide-react";
import { findJsonEntries, reformatJsonText } from "./jsonStudioModel";
import "./studentUtilities.css";
import "./jsonStudio.css";
import "./jsonStudioRefinements.css";

const SAMPLE_JSON = `{
  "app": "Lycium",
  "studio": "JSON Studio",
  "features": ["format", "minify", "validate"],
  "localOnly": true
}`;

const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function JsonStudioUtility() {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");
  const [copiedPointer, setCopiedPointer] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState("");
  const [transformError, setTransformError] = useState("");
  const revision = useRef(0);
  const replaceInput = (text: string) => {
    revision.current++;
    setInput(text);
    setImportMessage("");
    setTransformError("");
  };
  const ready = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);

  const parsed = useMemo(() => {
    try {
      const value: unknown = JSON.parse(input);
      return { ok: true as const, value, error: "" };
    } catch (err) {
      return { ok: false as const, value: null, error: err instanceof Error ? err.message : "Invalid JSON" };
    }
  }, [input]);
  const entries = useMemo(() => parsed.ok ? findJsonEntries(parsed.value, query) : [], [parsed, query]);

  const transformJson = (pretty: boolean) => {
    if (!parsed.ok) return;
    try { replaceInput(reformatJsonText(input, pretty)); }
    catch (err) { setTransformError(err instanceof Error ? err.message : "Could not reformat JSON."); }
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const downloadJson = () => {
    const blob = new Blob([input], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "data.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyPointer = async (pointer: string) => {
    try { await navigator.clipboard.writeText(pointer); setCopiedPointer(pointer); window.setTimeout(() => setCopiedPointer(null), 1300); } catch { setCopiedPointer(null); }
  };

  const importJsonFile = async (file: File | undefined) => {
    if (!file) return;
    const request = ++revision.current;
    if (file.size > 5 * 1024 * 1024) { setImportMessage("Choose a JSON file no larger than 5 MB."); return; }
    try {
      setImportMessage("Reading JSON file…");
      const text = await file.text();
      if (request !== revision.current) return;
      replaceInput(text);
      setImportMessage(`Loaded ${file.name}`);
    }
    catch { if (request === revision.current) setImportMessage("Could not read this file."); }
  };

  return (
    <div className="utility-chemistry json-studio-workspace">
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <label className="json-studio-import"><FileUp size={14}/> Import JSON<input type="file" accept=".json,application/json" aria-label="Import JSON file" onChange={(event) => { void importJsonFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/></label>
        {importMessage && <span className="json-studio-import-message" role="status">{importMessage}</span>}
        <button type="button" className="utility-primary-button" disabled={!parsed.ok} onClick={() => transformJson(true)}>
          <Sparkles size={14} /> Format
        </button>
        <button type="button" className="utility-chip" disabled={!parsed.ok} onClick={() => transformJson(false)}>
          <Minimize2 size={13} /> Minify
        </button>
        <button type="button" className="utility-chip" onClick={() => void copyJson()}>
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="utility-chip" onClick={downloadJson}>
          <Download size={13} /> Download .json
        </button>
      </div>

      {transformError && <p role="alert">{transformError}</p>}
      <div className="json-studio-grid">
        <label className="json-studio-editor"><span>JSON document</span><textarea aria-label="JSON editor" rows={18} value={input} onChange={(e) => replaceInput(e.target.value)} spellCheck={false} disabled={!ready}/></label>
        <section className="json-studio-inspector" aria-label="JSON structure inspector">
          <div className="json-studio-inspector-heading"><div><strong>Structure</strong><small>{parsed.ok ? `${entries.length === 300 ? "300 shown (limit)" : `${entries.length} values`}` : "Waiting for valid JSON"}</small></div><label className="json-studio-search"><Search size={14}/><input type="search" aria-label="Search JSON structure" placeholder="Find key, value, or path" value={query} onChange={event => setQuery(event.target.value)} disabled={!ready || !parsed.ok}/></label></div>
          {parsed.ok ? <ul role="list" className="json-studio-tree">{entries.map((entry,index) => <li key={`${entry.pointer}-${index}`} style={{ "--json-depth": Math.min(entry.depth, 8) } as CSSProperties}><button type="button" onClick={() => void copyPointer(entry.pointer)} aria-label={`Copy JSON Pointer for ${entry.pointer || "root"}`} title="Copy JSON Pointer"><span className="json-studio-entry-heading"><code>{entry.key}</code><small className="json-studio-kind">{entry.kind}</small>{copiedPointer === entry.pointer ? <Check size={13}/> : <Copy size={13}/>}</span><small className="json-studio-entry-preview">{entry.preview}</small><small className="json-studio-pointer">{entry.pointer || "(root)"}</small></button></li>)}{entries.length === 0 && <li className="json-studio-empty">No matching values.</li>}</ul> : <p className="json-studio-empty">Fix the syntax error to inspect its structure.</p>}
          <small>Inspector uses browser-parsed values; format and minify preserve the original JSON tokens.</small>
          <span className="json-studio-copy-status" role="status">{copiedPointer !== null ? "Copied JSON Pointer" : ""}</span>
        </section>
      </div>

      {parsed.ok ? (
        <div className="utility-verdict is-pass">Valid JSON ({input.length} characters)</div>
      ) : (
        <div className="utility-verdict is-fail" role="alert">{parsed.error}</div>
      )}
    </div>
  );
}
