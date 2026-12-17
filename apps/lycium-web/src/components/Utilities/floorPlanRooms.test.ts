import { expect, it } from "vitest";
import { createFloorPlan, validateFloorPlan } from "./floorPlanModel";
import { detectFloorRooms, validPartition } from "./floorPlanRooms";
it("detects connected enclosed regions and ignores dangling walls", () => {
  const plan = createFloorPlan(); plan.roomWidth=6; plan.roomDepth=4;
  plan.partitions=[{id:"a",x1:3,y1:0,x2:3,y2:4},{id:"b",x1:3,y1:2,x2:6,y2:2}];
  expect(detectFloorRooms(plan).map(r => r.area).sort((a,b)=>a-b)).toEqual([6,6,12]);
  expect(validateFloorPlan(plan)).toBe(plan);
  expect(validPartition({id:"x",x1:0,y1:0,x2:1,y2:1},6,4)).toBe(false);
});
