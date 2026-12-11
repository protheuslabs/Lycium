"use client";

import { useMemo, useState } from "react";
import "./studentUtilities.css";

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

  const result = useMemo(() => {
    try {
      const schema = JSON.parse(schemaText) as { type?: string; required?: string[]; properties?: Record<string, { type?: string }> };
      const data = JSON.parse(dataText) as Record<string, unknown>;
      const errors: string[] = [];
      if (schema.type === "object" && (typeof data !== "object" || data === null || Array.isArray(data))) {
        errors.push("Root value must be an object.");
      }
      for (const req of schema.required ?? []) {
        if (!(req in data)) errors.push(`Missing required property: "${req}".`);
      }
      for (const [key, prop] of Object.entries(schema.properties ?? {})) {
        if (key in data && prop.type && typeof data[key] !== prop.type) {
          errors.push(`Property "${key}" must be of type ${prop.type}.`);
        }
      }
      return { ok: errors.length === 0, errors };
    } catch (err) {
      return { ok: false, errors: [err instanceof Error ? err.message : "Invalid JSON"] };
    }
  }, [schemaText, dataText]);

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>JSON Schema</span><textarea rows={7} value={schemaText} onChange={(e) => setSchemaText(e.target.value)} style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.8rem" }} /></label>
        <label className="utility-chem-field"><span>JSON Data</span><textarea rows={7} value={dataText} onChange={(e) => setDataText(e.target.value)} style={{ fontFamily: "var(--lycium-font-mono, monospace)", fontSize: "0.8rem" }} /></label>
      </div>
      {result.ok ? (
        <div className="utility-verdict is-pass">Valid against schema</div>
      ) : (
        <div className="utility-verdict is-fail" role="alert">{result.errors.join(" ")}</div>
      )}
    </div>
  );
}
