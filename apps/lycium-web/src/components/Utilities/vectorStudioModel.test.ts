import { describe, expect, it } from "vitest";
import { createVectorDocument, parseVectorDocument, vectorFileName } from "./vectorStudioModel";

describe("Vector Studio document contract", () => {
  it("creates and round-trips a versioned editable canvas document", () => {
    const document = createVectorDocument({ id: "design-1", title: "Course Figure", canvas: { objects: [{ type: "rect", left: 20 }] } });
    expect(parseVectorDocument(JSON.parse(JSON.stringify(document)))).toEqual(document);
  });

  it("keeps UI Designer projects separate while migrating older vector files to Vector Studio", () => {
    const ui = createVectorDocument({ id: "ui-1", kind: "ui", title: "Sign in screen" });
    expect(parseVectorDocument(JSON.parse(JSON.stringify(ui))).kind).toBe("ui");
    const legacy = { ...createVectorDocument({ id: "legacy" }) } as Record<string, unknown>;
    delete legacy.kind;
    expect(parseVectorDocument(legacy).kind).toBe("vector");
    expect(() => parseVectorDocument({ ...ui, kind: "unknown" })).toThrow("workspace type is not supported");
  });

  it("rejects unsupported or malformed documents", () => {
    expect(() => parseVectorDocument({})).toThrow("not a Vector Studio document");
    expect(() => parseVectorDocument({ ...createVectorDocument(), schemaVersion: 99 })).toThrow("version is not supported");
    expect(() => parseVectorDocument({ ...createVectorDocument(), canvas: null })).toThrow("canvas data is invalid");
  });

  it("creates safe deterministic export names", () => {
    expect(vectorFileName("Course Figure / 1", "svg")).toBe("course-figure-1.svg");
    expect(vectorFileName("  ", "json")).toBe("vector-design.json");
  });
});

it("rejects incomplete editable canvas snapshots rather than treating them as empty projects", () => {
  const doc = createVectorDocument();
  expect(() => parseVectorDocument({ ...doc, canvas: {} })).toThrow("canvas data is invalid");
  expect(() => parseVectorDocument({ ...doc, canvas: { objects: "not an array" } })).toThrow("canvas data is invalid");
});
