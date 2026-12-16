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
});
