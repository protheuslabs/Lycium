import { describe, expect, it } from "vitest";
import { validateJsonSchemaSubset } from "./jsonSchemaModel";

describe("bounded JSON Schema validation", () => {
  it("checks nested properties, required values, enums, and constraints", () => {
    const schema = JSON.stringify({
      type: "object",
      required: ["user"],
      properties: {
        user: {
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 3 },
            score: { type: "integer", minimum: 0, maximum: 10, enum: [1, 2, 3] },
          },
        },
      },
    });
    const result = validateJsonSchemaSubset(schema, '{"user":{"name":"Al","score":11}}');
    expect(result.ok).toBe(false);
    expect(result.errors.map(issue => issue.path)).toContain("$.user.name");
    expect(result.errors.map(issue => issue.path)).toContain("$.user.score");
  });
  it("checks arrays, additional properties, and reports unsupported keywords", () => {
    const result = validateJsonSchemaSubset('{"type":"object","additionalProperties":false,"properties":{"tags":{"type":"array","items":{"type":"string"}}},"$ref":"#/defs/x"}', '{"tags":["ok",2],"extra":true}');
    expect(result.errors.map(issue => issue.path)).toContain("$.tags[1]");
    expect(result.errors.map(issue => issue.path)).toContain("$.extra");
    expect(result.warnings[0]?.message).toMatch(/not evaluated/);
  });
  it("supports boolean schemas, validates JSON syntax, and bounds input size", () => {
    expect(validateJsonSchemaSubset("true", "null").ok).toBe(true);
    expect(validateJsonSchemaSubset("false", "null").ok).toBe(false);
    expect(validateJsonSchemaSubset("{", "null").errors[0]?.path).toBe("Schema");
    expect(validateJsonSchemaSubset(" ".repeat(200_001), "null").errors[0]?.path).toBe("Input");
  });
  it("cannot hide a real error behind a full warning list", () => {
    const schema = { ...Object.fromEntries(Array.from({ length: 50 }, (_, i) => ["unknown" + i, true])), type: "integer" };
    const result = validateJsonSchemaSubset(JSON.stringify(schema), '"wrong"');
    expect(result.warnings).toHaveLength(50);
    expect(result.ok).toBe(false);
    expect(result.errors[0]?.message).toContain("Expected integer");
  });
  it("rejects malformed declarations and negative limits instead of ignoring them", () => {
    const result = validateJsonSchemaSubset('{"minItems":-1,"required":"foo","minimum":"4","type":[]}', "{}");
    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(4);
  });
});

it("supports deep structural uniqueItems and reports duplicate paths", () => {
  expect(validateJsonSchemaSubset('{"uniqueItems":true}', '[{"x":1,"y":2},{"y":2,"x":1}]').errors).toEqual([{path:"$[1]",message:"Array item duplicates an earlier item."}]);
  expect(validateJsonSchemaSubset('{"uniqueItems":true}', '[1,"1",null,{"x":1}]').ok).toBe(true);
  expect(validateJsonSchemaSubset('{"uniqueItems":false}', '[1,1]').ok).toBe(true);
  expect(validateJsonSchemaSubset('{"uniqueItems":1}', '[]').ok).toBe(false);
});
it("rejects nonfinite numbers even in a permissive schema", () => {
  expect(validateJsonSchemaSubset("true", '{"value":1e400}').errors[0]?.path).toBe("Data");
  expect(validateJsonSchemaSubset('{"type":"number"}', '1e30').ok).toBe(true);
  expect(validateJsonSchemaSubset('{"uniqueItems":true}', "[".repeat(100)+"1"+"]".repeat(100)).ok).toBe(false);
});
