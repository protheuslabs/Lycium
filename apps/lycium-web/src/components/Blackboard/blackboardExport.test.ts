import { describe,expect,it } from "vitest";
import { addObject,createBlackboardDocument,createObject } from "./blackboardModel";
import { exportBlackboardSvg } from "./blackboardExport";

describe("Blackboard export",()=>{
  it("exports mathematical notation as MathML rather than raw LaTeX text",()=>{
    const equation=createObject("equation",{x:0,y:0,width:220,height:70,latex:"\\frac{x^2}{2}"});
    const svg=exportBlackboardSvg(addObject(createBlackboardDocument(),equation));
    expect(svg).toContain("<foreignObject");
    expect(svg).toContain("<math");
    expect(svg).toContain("<mfrac>");
    expect(svg).not.toContain(">\\frac{x^2}{2}<");
  });
});
