import { describe, expect, it } from "vitest";
import { addObject, arrange, createBlackboardDocument, createObject, detectOverlaps, duplicateObjects, executeBatch, getBounds, groupObjects, objectBounds, parseBlackboard, resizeObject, serializeBlackboard, ungroupObjects, updateObject } from "./blackboardModel";
import { createInstrumentSnapshot } from "./instrumentSnapshots";
import { MOLECULE_EXAMPLES } from "../Molecule/moleculeModel";

describe("Blackboard document model",()=>{
  it("round-trips versioned documents with stable object identifiers",()=>{
    const object=createObject("rectangle",{x:12,y:24,width:180,height:90,rounded:true});
    const document=addObject(createBlackboardDocument("Lesson diagram"),object);
    const restored=parseBlackboard(JSON.parse(serializeBlackboard(document)));
    expect(restored).toEqual(document);
    expect(restored.objects[0].id).toBe(object.id);
  });

  it("computes bounds and deterministic alignment",()=>{
    let document=createBlackboardDocument();
    const first=createObject("rectangle",{x:20,y:40,width:100,height:80});
    const second=createObject("ellipse",{x:240,y:120,width:60,height:50});
    document=addObject(addObject(document,first),second);
    expect(getBounds(document)).toEqual({x:20,y:40,width:280,height:130});
    document=arrange(document,[first.id,second.id],"align-top");
    expect(document.objects.map(item=>item.y)).toEqual([40,40]);
  });

  it("groups, ungroups, updates, and detects overlaps",()=>{
    let document=createBlackboardDocument();
    const first=createObject("rectangle",{x:0,y:0,width:100,height:100});
    const second=createObject("ellipse",{x:70,y:70,width:100,height:100});
    document=addObject(addObject(document,first),second);
    expect(detectOverlaps(document)).toEqual([[first.id,second.id]]);
    document=groupObjects(document,[first.id,second.id]);
    expect(new Set(document.objects.map(item=>item.groupId)).size).toBe(1);
    document=ungroupObjects(document,[first.id]);
    expect(document.objects.every(item=>item.groupId===undefined)).toBe(true);
    document=updateObject(document,first.id,{rotation:45});
    expect(document.objects[0].rotation).toBe(45);
  });

  it("includes rotation in selection and export bounds",()=>{
    const object=createObject("rectangle",{x:0,y:0,width:100,height:40,rotation:90});
    const bounds=objectBounds(object);
    expect(bounds.width).toBeCloseTo(40);
    expect(bounds.height).toBeCloseTo(100);
    expect(bounds.x).toBeCloseTo(30);
    expect(bounds.y).toBeCloseTo(-30);
  });

  it("executes an atomic command batch and rejects duplicate ids",()=>{
    const initial=createBlackboardDocument();
    const object=createObject("text",{x:0,y:0,text:"Mass is conserved"});
    const result=executeBatch(initial,[{operation:"createObject",object},{operation:"updateObject",id:object.id,patch:{x:80}}]);
    expect(result.ok).toBe(true);
    if(result.ok)expect(result.document.objects[0].x).toBe(80);
    const failed=executeBatch(initial,[{operation:"createObject",object},{operation:"createObject",object}]);
    expect(failed.ok).toBe(false);
    expect(failed.document).toEqual(initial);
  });

  it("keeps instrument source metadata and self-contained SVG assets",()=>{
    const snapshot=createInstrumentSnapshot("molecule");
    expect(snapshot.asset.dataUrl).toMatch(/^data:image\/svg\+xml/);
    expect(snapshot.object.toolType).toBe("molecule");
    expect(snapshot.object.sourceDocument).toEqual(MOLECULE_EXAMPLES.water);
    expect(decodeURIComponent(snapshot.asset.dataUrl)).toContain(">O</text>");
  });

  it("resizes vector content rather than only its selection box",()=>{
    const line=createObject("line",{x:0,y:0,width:100,height:50,points:[{x:0,y:0},{x:100,y:50}]});
    const resized=resizeObject(line,200,100);
    expect(resized.type).toBe("line");
    if(resized.type==="line")expect(resized.points[1]).toEqual({x:200,y:100});
    const text=createObject("text",{x:0,y:0,width:100,height:40,text:"Matter"});
    expect(resizeObject(text,200,80).style.fontSize).toBe(text.style.fontSize*2);
  });
});

it("duplicates a grouped selection above even sparse layers while keeping the new group separate",()=>{
  const first=createObject("rectangle",{x:0,y:0,layer:90}), second=createObject("text",{x:0,y:0,layer:100,text:"Label"});
  const board=groupObjects({...createBlackboardDocument(),objects:[first,second]},[first.id,second.id]);
  const result=duplicateObjects(board,[first.id,second.id]);
  const copies=result.document.objects.filter(item=>result.ids.includes(item.id));
  expect(copies.map(item=>item.layer)).toEqual([101,102]);
  expect(copies[0]?.groupId).toBeTruthy();
  expect(copies[0]?.groupId).toBe(copies[1]?.groupId);
  expect(copies[0]?.groupId).not.toBe(board.objects[0]?.groupId);
});
