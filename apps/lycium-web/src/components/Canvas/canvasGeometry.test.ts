import { describe,expect,it } from "vitest";
import { constrainPoint,rectContains,rectFromPoints,rectIntersects,smoothStroke,snapValue,strokePath } from "./canvasGeometry";

describe("shared canvas geometry",()=>{
  it("normalizes reverse-direction geometry and selection overlap",()=>{const rect=rectFromPoints({x:80,y:70},{x:20,y:10});expect(rect).toEqual({x:20,y:10,width:60,height:60});expect(rectContains(rect,{x:30,y:20,width:20,height:20})).toBe(true);expect(rectIntersects(rect,{x:70,y:60,width:30,height:30})).toBe(true);});
  it("constrains lines and supports temporary snap overrides",()=>{const point=constrainPoint({x:0,y:0},{x:40,y:12});expect(point.y).toBeCloseTo(0);expect(snapValue(37,24,true)).toBe(48);expect(snapValue(37,24,false)).toBe(37);});
  it("smooths freehand strokes while preserving endpoints",()=>{const points=[{x:0,y:0},{x:10,y:12},{x:20,y:8},{x:30,y:20}],smoothed=smoothStroke(points);expect(smoothed[0]).toEqual(points[0]);expect(smoothed.at(-1)).toEqual(points.at(-1));expect(strokePath(points)).toContain(" Q ");});
});
