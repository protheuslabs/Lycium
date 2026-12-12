import { describe, expect, it } from "vitest";
import { importThreeDFile } from "./threeDStudioInterchange";

function binaryStl(facets: Array<[[number,number,number],[number,number,number],[number,number,number]]>): File {
  const bytes=new Uint8Array(84+facets.length*50);const view=new DataView(bytes.buffer);view.setUint32(80,facets.length,true);
  facets.forEach((vertices,facet)=>{
    const offset=84+facet*50;let cursor=offset;
    for(const value of [0,0,1,...vertices.flat()]){view.setFloat32(cursor,value,true);cursor+=4;}
    view.setUint16(cursor,0,true);
  });
  return new File([bytes],"fixture.stl",{type:"model/stl"});
}

describe("3D Studio interchange",()=>{
  it("imports a root STL mesh and welds its disconnected triangle vertices",async()=>{
    const file=binaryStl([
      [[0,0,0],[1,0,0],[1,1,0]],
      [[0,0,0],[1,1,0],[0,1,0]],
    ]);
    const result=await importThreeDFile(file);
    expect(result.document.objects).toHaveLength(1);
    expect(result.document.objects[0]).toMatchObject({kind:"mesh",name:"fixture"});
    const geometry=result.document.objects[0]!.geometry;
    expect(geometry?.kind).toBe("mesh");
    if(geometry?.kind!=="mesh")return;
    expect(geometry.vertices).toHaveLength(4);
    expect(geometry.faces).toHaveLength(2);
    expect(geometry.faces.flat()).toEqual(expect.arrayContaining([0,1,2,3]));
  });

  it("imports a hierarchy from an independent OBJ file",async()=>{
    const obj=["o Triangle","v 0 0 0","v 1 0 0","v 0 1 0","f 1 2 3"].join("\n");
    const result=await importThreeDFile(new File([obj],"triangle.obj",{type:"text/plain"}));
    expect(result.document.objects.some(object=>object.kind==="mesh"&&object.geometry?.kind==="mesh")).toBe(true);
    expect(result.warnings.some(warning=>warning.includes("MTL"))).toBe(true);
  });
});
