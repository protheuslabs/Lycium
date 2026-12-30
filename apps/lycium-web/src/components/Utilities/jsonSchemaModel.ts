export type SchemaIssue = { path: string; message: string };
export type SchemaValidation = { ok: boolean; errors: SchemaIssue[]; warnings: SchemaIssue[] };

const MAX_ERRORS = 50;
const MAX_DEPTH = 16;
const SUPPORTED_KEYWORDS = new Set(["type", "enum", "const", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "minLength", "maxLength", "minItems", "maxItems", "uniqueItems", "items", "minProperties", "maxProperties", "required", "properties", "additionalProperties"]);
const ANNOTATION_KEYWORDS = new Set(["$schema", "$id", "id", "title", "description", "default", "examples", "$comment", "readOnly", "writeOnly", "deprecated", "definitions", "$defs"]);
const SUPPORTED_TYPES = new Set(["object", "array", "string", "number", "integer", "boolean", "null"]);

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function pathProperty(path: string, key: string): string { return `${path}.${key.replaceAll("~", "~0").replaceAll("/", "~1")}`; }
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}
function matchesType(value: unknown, type: string): boolean {
  if (type === "null") return value === null;
  if (type === "array") return Array.isArray(value);
  if (type === "object") return isRecord(value);
  if (type === "integer") return typeof value === "number" && Number.isInteger(value);
  return typeof value === type;
}

export function validateJsonSchemaSubset(schemaSource: string, dataSource: string): SchemaValidation {
  if (schemaSource.length > 200_000 || dataSource.length > 200_000) return { ok: false, errors: [{ path: "Input", message: "Keep each JSON document under 200,000 characters." }], warnings: [] };
  let schema: unknown, data: unknown;
  try { schema = JSON.parse(schemaSource); } catch (cause) { return { ok: false, errors: [{ path: "Schema", message: cause instanceof Error ? cause.message : "Invalid JSON." }], warnings: [] }; }
  try { data = JSON.parse(dataSource, (_key, item: unknown) => {
    if (typeof item === "number" && !Number.isFinite(item)) throw new Error("JSON number exceeds the supported numeric range.");
    return item;
  }); } catch (cause) { return { ok: false, errors: [{ path: "Data", message: cause instanceof Error ? cause.message : "Invalid JSON." }], warnings: [] }; }
  for (const [label, root] of [["Schema", schema], ["Data", data]] as const) {
    const queue = [{ value: root, depth: 0 }];
    while (queue.length) {
      const { value, depth } = queue.pop()!;
      if (depth > MAX_DEPTH * 4) return { ok: false, errors: [{ path: label, message: "JSON document nesting exceeds the supported limit." }], warnings: [] };
      if (Array.isArray(value) || isRecord(value)) for (const nested of Object.values(value)) queue.push({ value: nested, depth: depth + 1 });
    }
  }
  const errors: SchemaIssue[] = [], warnings: SchemaIssue[] = [];
  const issue = (list: SchemaIssue[], path: string, message: string) => { if (list.length < MAX_ERRORS) list.push({ path, message }); };
  const visit = (current: unknown, spec: unknown, path: string, depth: number) => {
    if (depth > MAX_DEPTH) { issue(errors, path, `Schema nesting exceeds ${MAX_DEPTH} levels.`); return; }
    if (spec === true) return;
    if (spec === false) { issue(errors, path, "This value is disallowed by the schema."); return; }
    if (!isRecord(spec)) { issue(errors, path, "Schema must be an object or boolean."); return; }
    for (const key of Object.keys(spec)) if (!SUPPORTED_KEYWORDS.has(key) && !ANNOTATION_KEYWORDS.has(key)) issue(warnings, path, `Keyword "${key}" is not evaluated by this lightweight validator.`);

    for (const key of ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"] as const) {
      if (Object.hasOwn(spec, key) && (typeof spec[key] !== "number" || !Number.isFinite(spec[key]))) issue(errors, path, `Schema keyword "${key}" must be a finite number.`);
    }
    for (const key of ["minLength", "maxLength", "minItems", "maxItems", "minProperties", "maxProperties"] as const) {
      if (Object.hasOwn(spec, key) && (!Number.isInteger(spec[key]) || Number(spec[key]) < 0)) issue(errors, path, `Schema keyword "${key}" must be a nonnegative integer.`);
    }
    if (Object.hasOwn(spec, "required") && (!Array.isArray(spec.required) || !spec.required.every(key => typeof key === "string") || new Set(spec.required).size !== spec.required.length)) issue(errors, path, 'Schema keyword "required" must be an array of unique strings.');
    if (Object.hasOwn(spec, "uniqueItems") && typeof spec.uniqueItems !== "boolean") issue(errors, path, 'Schema keyword "uniqueItems" must be a boolean.');
    if (Object.hasOwn(spec, "enum") && !Array.isArray(spec.enum)) issue(errors, path, 'Schema keyword "enum" must be an array.');
    if (Object.hasOwn(spec, "properties") && !isRecord(spec.properties)) issue(errors, path, 'Schema keyword "properties" must be an object.');
    for (const key of ["items", "additionalProperties"] as const) {
      if (Object.hasOwn(spec, key) && !isRecord(spec[key]) && typeof spec[key] !== "boolean") issue(errors, path, `Schema keyword "${key}" must be a schema object or boolean.`);
    }

    const allowed = spec.type;
    if (allowed !== undefined) {
      const types = Array.isArray(allowed) ? allowed : [allowed];
      if (!types.length || new Set(types).size !== types.length || !types.every(type => typeof type === "string" && SUPPORTED_TYPES.has(type))) issue(errors, path, "Schema contains an unsupported type declaration.");
      else if (!types.some(type => matchesType(current, type as string))) { issue(errors, path, `Expected ${types.join(" or ")}.`); return; }
    }
    if (Array.isArray(spec.enum) && !spec.enum.some(option => stableJson(option) === stableJson(current))) issue(errors, path, "Value is not one of the allowed enum values.");
    if (Object.hasOwn(spec, "const") && stableJson(spec.const) !== stableJson(current)) issue(errors, path, "Value does not match the required constant.");
    if (typeof current === "number") {
      if (typeof spec.minimum === "number" && current < spec.minimum) issue(errors, path, `Must be at least ${spec.minimum}.`);
      if (typeof spec.maximum === "number" && current > spec.maximum) issue(errors, path, `Must be at most ${spec.maximum}.`);
      if (typeof spec.exclusiveMinimum === "number" && current <= spec.exclusiveMinimum) issue(errors, path, `Must be greater than ${spec.exclusiveMinimum}.`);
      if (typeof spec.exclusiveMaximum === "number" && current >= spec.exclusiveMaximum) issue(errors, path, `Must be less than ${spec.exclusiveMaximum}.`);
    }
    if (typeof current === "string") {
      const length = Array.from(current).length;
      if (typeof spec.minLength === "number" && length < spec.minLength) issue(errors, path, `Must contain at least ${spec.minLength} characters.`);
      if (typeof spec.maxLength === "number" && length > spec.maxLength) issue(errors, path, `Must contain at most ${spec.maxLength} characters.`);
    }
    if (Array.isArray(current)) {
      if (spec.uniqueItems === true) {
        const seen = new Set<string>();
        current.forEach((item, index) => {
          const canonical = stableJson(item);
          if (seen.has(canonical)) issue(errors, `${path}[${index}]`, "Array item duplicates an earlier item.");
          seen.add(canonical);
        });
      }
      if (typeof spec.minItems === "number" && current.length < spec.minItems) issue(errors, path, `Must contain at least ${spec.minItems} items.`);
      if (typeof spec.maxItems === "number" && current.length > spec.maxItems) issue(errors, path, `Must contain at most ${spec.maxItems} items.`);
      if (spec.items !== undefined) current.forEach((item, index) => visit(item, spec.items, `${path}[${index}]`, depth + 1));
    }
    if (isRecord(current)) {
      if (typeof spec.minProperties === "number" && Object.keys(current).length < spec.minProperties) issue(errors, path, `Must contain at least ${spec.minProperties} properties.`);
      if (typeof spec.maxProperties === "number" && Object.keys(current).length > spec.maxProperties) issue(errors, path, `Must contain at most ${spec.maxProperties} properties.`);
      if (Array.isArray(spec.required)) for (const key of spec.required) if (typeof key === "string" && !Object.hasOwn(current, key)) issue(errors, pathProperty(path, key), "Required property is missing.");
      const properties = isRecord(spec.properties) ? spec.properties : {};
      for (const [key, propertySchema] of Object.entries(properties)) if (Object.hasOwn(current, key)) visit(current[key], propertySchema, pathProperty(path, key), depth + 1);
      for (const key of Object.keys(current)) if (!Object.hasOwn(properties, key)) {
        if (spec.additionalProperties === false) issue(errors, pathProperty(path, key), "Additional property is not allowed.");
        else if (isRecord(spec.additionalProperties) || typeof spec.additionalProperties === "boolean") visit(current[key], spec.additionalProperties, pathProperty(path, key), depth + 1);
      }
    }
  };
  visit(data, schema, "$", 0);
  return { ok: errors.length === 0, errors, warnings };
}
