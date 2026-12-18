"use client";

import "./utilityRefinement.css";

import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, Braces, Download, RotateCcw } from "lucide-react";
import { validateJsonSchemaSubset } from "./jsonSchemaModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";
import "./jsonSchemaRefinements.css";

const SAMPLE_SCHEMA = `{
  "type": "object",
  "required": ["name", "credits"],
  "properties": {
    "name": { "type": "string" },
    "credits": { "type": "number" }
  }
}`;

const SAMPLE_DATA = `{
  "name": "Calculus I",
  "credits": 4
}`;

export function JsonSchemaUtility() {
  const [schemaText, setSchemaText] = useState(SAMPLE_SCHEMA);
  const [dataText, setDataText] = useState(SAMPLE_DATA);
  const [formatMessage, setFormatMessage] = useState("");

  const result = useMemo(() => validateJsonSchemaSubset(schemaText, dataText), [schemaText, dataText]);
  const [copyStatus, setCopyStatus] = useState("");
  const copyReport = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(result, null, 2)); setCopyStatus("Report copied."); } catch { setCopyStatus("Clipboard unavailable."); }
  };
  const downloadReport = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "schema-validation.json"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const formatDocument = (target: "schema" | "data", compact = false) => {
    try {
      const formatted = JSON.stringify(JSON.parse(target === "schema" ? schemaText : dataText), null, compact ? undefined : 2);
      if (target === "schema") setSchemaText(formatted); else setDataText(formatted);
      setFormatMessage(`${target === "schema" ? "Schema" : "Data"} ${compact ? "minified" : "formatted"}`);
    } catch (error) {
      setFormatMessage(`${target === "schema" ? "Schema" : "Data"} is not valid JSON: ${error instanceof Error ? error.message : "parse error"}`);
    }
  };

  return (
    <div className="utility-chemistry utility-refined json-schema-workspace">
      <div className="utility-row-actions"><button type="button" className="utility-chip" onClick={() => {
        setSchemaText(SAMPLE_SCHEMA); setDataText(SAMPLE_DATA); setFormatMessage("Example restored."); setCopyStatus("");
      }}>Load example</button></div>
      <div className="json-schema-editors">
        <label className="utility-chem-field"><span>JSON Schema <button type="button" onClick={() => formatDocument("schema")}><Braces size={13}/> Format</button><button type="button" onClick={() => formatDocument("schema", true)}>Minify</button></span><textarea aria-label="JSON Schema" rows={12} value={schemaText} onChange={(e) => setSchemaText(e.target.value)} spellCheck={false}/></label>
        <label className="utility-chem-field"><span>JSON Data <button type="button" onClick={() => formatDocument("data")}><Braces size={13}/> Format</button><button type="button" onClick={() => formatDocument("data", true)}>Minify</button></span><textarea aria-label="JSON Data" rows={12} value={dataText} onChange={(e) => setDataText(e.target.value)} spellCheck={false}/></label>
      </div>
      <div className="json-schema-actions"><span role="status">{copyStatus || formatMessage}</span><div className="json-schema-action-group"><button type="button" onClick={() => void copyReport()}>Copy report</button><button type="button" onClick={downloadReport}><Download size={13}/> Export report</button><button type="button" onClick={() => { setSchemaText(SAMPLE_SCHEMA); setDataText(SAMPLE_DATA); setFormatMessage("Sample restored"); }}><RotateCcw size={13}/> Restore example</button></div></div>
      {result.ok ? <div className="utility-verdict is-pass" role="status"><CheckCircle2 size={16}/> Valid against supported schema keywords</div> : <div className="utility-verdict is-fail" role="alert"><AlertCircle size={16}/> {result.errors.length} validation issue(s)</div>}
      {result.errors.length > 0 && <ol className="json-schema-issues">{result.errors.map((issue, index) => <li key={`${issue.path}-${index}`}><code>{issue.path}</code><span>{issue.message}</span></li>)}</ol>}
      {result.warnings.length > 0 && <div className="json-schema-warnings"><Info size={15}/><div><strong>Some schema keywords were not checked.</strong><ul>{result.warnings.map((issue, index) => <li key={index}><code>{issue.path}</code> {issue.message}</li>)}</ul></div></div>}
      <small>Supported: types, required, properties, additionalProperties, enum, const, numeric bounds, string lengths, item counts, and nested item/property schemas. This lightweight validator does not implement every JSON Schema draft keyword.</small>
    </div>
  );
}
