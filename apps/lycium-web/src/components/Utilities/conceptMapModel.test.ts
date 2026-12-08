import { describe, expect, it } from "vitest";
import { addMapLink, addMapNode, EMPTY_CONCEPT_MAP, mapLayout, normalizeConceptMap, removeMapLink, removeMapNode, updateMapLink } from "./conceptMapModel";

describe("shared mind and concept map model", () => {
  it("supports two layouts from the same ideas and labeled links", () => {
    let map = addMapNode(EMPTY_CONCEPT_MAP, { id: "a", text: "First idea", parentId: "root", relation: "includes" });
    map = addMapNode(map, { id: "b", text: "Second idea", parentId: "root", relation: "supports" });
    const mind = mapLayout(map);
    map = { ...map, kind: "concept" };
    const concept = mapLayout(map);
    expect(mind.root).toBeDefined();
    expect(mind.a).toBeDefined();
    expect(concept.a.y).toBeGreaterThan(concept.root.y);
    expect(concept.a.x).not.toBe(concept.b.x);
  });
  it("adds, edits, rejects duplicate, and removes cross connections", () => {
    let map = addMapNode(EMPTY_CONCEPT_MAP, { id: "a", text: "A", parentId: "root", relation: "" });
    map = addMapNode(map, { id: "b", text: "B", parentId: "root", relation: "" });
    map = addMapLink(map, { id: "ab", source: "a", target: "b", label: "supports" });
    expect(() => addMapLink(map, { id: "ab2", source: "a", target: "b", label: "duplicates" })).toThrow("already connected");
    expect(updateMapLink(map, "ab", "contrasts with").links[0]?.label).toBe("contrasts with");
    expect(removeMapLink(map, "ab").links).toHaveLength(0);
  });
  it("removes descendant branches and repairs malformed local data", () => {
    let map = addMapNode(EMPTY_CONCEPT_MAP, { id: "a", text: "A", parentId: "root", relation: "" });
    map = addMapNode(map, { id: "b", text: "B", parentId: "a", relation: "" });
    map = addMapNode(map, { id: "c", text: "C", parentId: "root", relation: "" });
    map = addMapLink(map, { id: "bc", source: "b", target: "c", label: "related" });
    const remaining = removeMapNode(map, "a");
    expect(remaining.nodes.map(node => node.id)).toEqual(["root", "c"]);
    expect(remaining.links).toHaveLength(0);
    const repaired = normalizeConceptMap({ kind: "concept", nodes: [{ id: "r", text: "Root", parentId: null }, { id: "x", text: "X", parentId: "missing" }, { id: "x", text: "Duplicate", parentId: "r" }] });
    expect(repaired.nodes).toHaveLength(2);
    expect(repaired.nodes[1]?.parentId).toBe("r");
  });
});
