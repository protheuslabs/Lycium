"use client";

import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { validateJsonSchemaSubset } from "./jsonSchemaModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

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

  const result = useMemo(() => validateJsonSchemaSubset(schemaText, dataText), [schemaText, dataText]);

  return (
    <div className="utility-chemistry json-schema-workspace">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>JSON Schema</span><textarea aria-label="JSON Schema" rows={12} value={schemaText} onChange={(e) => setSchemaText(e.target.value)} spellCheck={false}/></label>
        <label className="utility-chem-field"><span>JSON Data</span><textarea aria-label="JSON Data" rows={12} value={dataText} onChange={(e) => setDataText(e.target.value)} spellCheck={false}/></label>
      </div>
      {result.ok ? <div className="utility-verdict is-pass" role="status"><CheckCircle2 size={16}/> Valid against supported schema keywords</div> : <div className="utility-verdict is-fail" role="alert"><AlertCircle size={16}/> {result.errors.length} validation issue(s)</div>}
      {result.errors.length > 0 && <ol className="json-schema-issues">{result.errors.map((issue, index) => <li key={`${issue.path}-${index}`}><code>{issue.path}</code><span>{issue.message}</span></li>)}</ol>}
      {result.warnings.length > 0 && <div className="json-schema-warnings"><Info size={15}/><div><strong>Some schema keywords were not checked.</strong><ul>{result.warnings.map((issue, index) => <li key={index}><code>{issue.path}</code> {issue.message}</li>)}</ul></div></div>}
      <small>Supported: types, required, properties, additionalProperties, enum, const, numeric bounds, string lengths, item counts, and nested item/property schemas. This lightweight validator does not implement every JSON Schema draft keyword.</small>
    </div>
  );
}
