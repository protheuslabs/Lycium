import { describe, expect, it } from "vitest";
import { arrangeDiagram, createDiagramDocument, type DiagramNode } from "./diagramStudioModel";
import { createFloorPlan, resizeFloorPlan } from "./floorPlanModel";
describe("design workflow regressions", () => {
  it("arranges roots in a shared column and feedback loops in bounded layers", () => {
    const nodes: DiagramNode[] = ["a","b","c","d"].map(id => ({id, kind:"process", label:id, description:"", position:{x:0,y:0}}));
    const doc = { ...createDiagramDocument("diagram"), nodes, connections:[{id:"ab",source:"a",target:"b",label:""},{id:"bc",source:"b",target:"c",label:""},{id:"cb",source:"c",target:"b",label:""}] };
    const arranged = arrangeDiagram(doc);
    expect(arranged.nodes.map(n=>n.position.x)).toEqual([80,320,560,80]);
    expect(new Set(arranged.nodes.map(n=>JSON.stringify(n.position))).size).toEqual(4);
  });
  it("rejects shrinking past existing openings and preserves full-sized furniture", () => {
    const plan = createFloorPlan();
    const withDoor = {...plan, openings: [{id:"door",kind:"door" as const,side:"north" as const,offset:5,width:0.9}]};
    expect(() => resizeFloorPlan(withDoor,"roomWidth",4)).toThrow(/extends past/);
    expect(resizeFloorPlan(withDoor,"roomWidth",8).roomWidth).toBe(8);
    expect(() => resizeFloorPlan(plan,"roomWidth",1)).toThrow(/furniture/);
  });
});
