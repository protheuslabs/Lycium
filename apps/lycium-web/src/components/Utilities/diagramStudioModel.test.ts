import { describe, expect, it } from "vitest";
import { addDiagramNode, connectDiagramNodes, createDiagramDocument, parseDiagramDocument, removeDiagramNode, sanitizeDiagramFilename } from "./diagramStudioModel";

function node(id: string) { return { id, kind: "process" as const, label: id, description: "", position: { x: 1, y: 2 } }; }

describe("diagram studio document", () => {
  it("validates typed documents and rejects mismatched app documents", () => {
    const document = createDiagramDocument("architecture");
    expect(parseDiagramDocument(document, "architecture").kind).toBe("architecture");
    expect(() => parseDiagramDocument(document, "diagram")).toThrow("Architecture Designer");
  });
  it("rejects dangling, duplicate, self and duplicate connections", () => {
    let document = addDiagramNode(createDiagramDocument("diagram"), node("a"));
    document = addDiagramNode(document, node("b"));
    document = connectDiagramNodes(document, { id: "ab", source: "a", target: "b", label: "calls" });
    expect(() => connectDiagramNodes(document, { id: "again", source: "a", target: "b", label: "" })).toThrow("already connected");
    expect(() => connectDiagramNodes(document, { id: "bad", source: "a", target: "missing", label: "" })).toThrow("invalid");
    expect(() => connectDiagramNodes(document, { id: "self", source: "a", target: "a", label: "" })).toThrow("invalid");
  });
  it("removes attached connections with the selected node", () => {
    let document = addDiagramNode(createDiagramDocument("diagram"), node("a"));
    document = addDiagramNode(document, node("b"));
    document = connectDiagramNodes(document, { id: "ab", source: "a", target: "b", label: "" });
    const next = removeDiagramNode(document, "a");
    expect(next.nodes.map((item) => item.id)).toEqual(["b"]);
    expect(next.connections).toEqual([]);
  });
  it("rejects non-finite positions and sanitizes export names", () => {
    expect(() => parseDiagramDocument({ ...createDiagramDocument("diagram"), nodes: [ { ...node("a"), position: { x: Infinity, y: 0 } } ] })).toThrow("node is invalid");
    expect(sanitizeDiagramFilename("  My architecture / v2  ")).toBe("my-architecture-v2.json");
  });
});
