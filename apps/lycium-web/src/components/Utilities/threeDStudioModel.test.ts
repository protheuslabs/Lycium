import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { applyWorldDeltaToLocalTransform, applyWorldDeltaToRoots, calculateWorldTransforms, reparentPreservingWorldTransforms } from "./threeDStudioTransforms";
import {
  createRoomDemoScene, createSceneDocument, executeThreeDStudioCommand, geometryToTopology, parseThreeDStudioDocument,
  primitiveGeometry, threeDStudioAgentApi,
} from "./threeDStudioModel";

describe("3D Studio scene model", () => {
  it("creates a validated room scene with stable object and material references", () => {
    const scene = createRoomDemoScene("room-test");
    expect(scene.format).toBe("lycium-3d-scene");
    expect(scene.coordinateSystem).toBe("right-handed-y-up");
    expect(scene.objects.length).toBeGreaterThan(10);
    expect(new Set(scene.objects.map(object => object.id)).size).toBe(scene.objects.length);
    expect(scene.objects.filter(object => object.kind === "mesh").every(object => scene.materials.some(item => item.id === object.materialId))).toBe(true);
  });

  it("validates geometry limits, material references, and parent cycles", () => {
    const scene = createSceneDocument("Model", "scene-test");
    const cube = executeThreeDStudioCommand(scene,{ type:"createPrimitive",primitive:"box",id:"cube-a" });
    expect(cube.ok).toBe(true);
    if (!cube.ok) return;
    const invalidMaterial = structuredClone(cube.document);
    invalidMaterial.objects[0]!.materialId = "missing";
    expect(() => parseThreeDStudioDocument(invalidMaterial)).toThrow(/missing material/);
    const cyclic = structuredClone(cube.document);
    cyclic.objects.push({ ...cyclic.objects[0]!, id:"group-a", name:"Group", kind:"group", geometry:undefined, materialId:undefined, parentId:"cube-a" });
    cyclic.objects[0]!.parentId = "group-a";
    expect(() => parseThreeDStudioDocument(cyclic)).toThrow(/cycles/);
    const invalidGeometry = structuredClone(cube.document);
    invalidGeometry.objects[0]!.geometry = { kind:"box",width:0,height:1,depth:1 };
    expect(() => parseThreeDStudioDocument(invalidGeometry)).toThrow(/width/);
  });

  it("builds editable topology for every supported primitive", () => {
    const kinds = ["box","sphere","cylinder","cone","plane","torus","pyramid","circle"] as const;
    for (const kind of kinds) {
      const topology = geometryToTopology(primitiveGeometry(kind));
      expect(topology.vertices.length,kind).toBeGreaterThan(3);
      expect(topology.faces.length,kind).toBeGreaterThan(0);
      expect(topology.faces.every(face => face.length >= 3 && face.every(index => index < topology.vertices.length)),kind).toBe(true);
    }
  });

  it("builds non-degenerate outward-facing closed primitive topology", () => {
    for (const kind of ["box", "sphere", "cylinder", "cone", "pyramid"] as const) {
      const { vertices, faces } = geometryToTopology(primitiveGeometry(kind));
      for (const face of faces) {
        const [a, b, c] = face.slice(0, 3).map(index => vertices[index]!);
        const ab = new THREE.Vector3(b![0]-a![0], b![1]-a![1], b![2]-a![2]);
        const ac = new THREE.Vector3(c![0]-a![0], c![1]-a![1], c![2]-a![2]);
        const normal = ab.cross(ac);
        expect(normal.lengthSq(), `${kind} face area`).toBeGreaterThan(1e-12);
        const center = face.reduce((sum, index) => sum.add(new THREE.Vector3(...vertices[index]!)), new THREE.Vector3()).divideScalar(face.length);
        expect(normal.dot(center), `${kind} outward winding`).toBeGreaterThan(0);
      }
    }
    const cone = geometryToTopology(primitiveGeometry("cone"));
    expect(cone.vertices.filter(vertex => vertex[1] === 0.5)).toHaveLength(1);
  });

  it("uses the validated command API for geometry, grouping, and property changes", () => {
    let scene = createSceneDocument("Commands","command-test");
    let result = executeThreeDStudioCommand(scene,{ type:"createPrimitive",primitive:"box",id:"box-a",name:"Block" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    scene = result.document;
    result = executeThreeDStudioCommand(scene,{ type:"setTransform",id:"box-a",transform:{ position:[1,2,3],rotation:[0,45,0] } });
    expect(result.ok && result.document.objects[0]?.position).toEqual([1,2,3]);
    if (!result.ok) return;
    result = executeThreeDStudioCommand(result.document,{ type:"setMaterial",id:"box-a",material:{ color:"#ff4400",metalness:0.3 } });
    if (!result.ok) return;
    const updatedMaterialId = result.document.objects[0]?.materialId;
    expect(result.document.materials.find(item => item.id === updatedMaterialId)?.color).toBe("#ff4400");
    result = executeThreeDStudioCommand(result.document,{ type:"duplicate",ids:["box-a"] });
    expect(result.ok && result.document.objects).toHaveLength(2);
    if (!result.ok) return;
    const duplicateId = result.affectedIds[0]!;
    result = executeThreeDStudioCommand(result.document,{ type:"group",ids:["box-a",duplicateId],id:"group-a" });
    expect(result.ok && result.document.objects.filter(item => item.parentId === "group-a")).toHaveLength(2);
  });

  it("preserves world transforms when grouping objects from transformed hierarchies", () => {
    let scene=createSceneDocument("Hierarchy transforms","world-group-test");
    for(const id of ["a","b","c"]){const result=executeThreeDStudioCommand(scene,{type:"createPrimitive",primitive:"box",id});if(!result.ok)throw new Error(result.error.message);scene=result.document;}
    const initialGroup=executeThreeDStudioCommand(scene,{type:"group",ids:["a","b"],id:"initial-group"});
    if(!initialGroup.ok)throw new Error(initialGroup.error.message);
    scene=initialGroup.document;
    const transforms:Array<[string,{position:[number,number,number];rotation:[number,number,number];scale:[number,number,number]}]>=[["initial-group",{position:[2,1,-1],rotation:[15,28,-12],scale:[2,2,2]}],["a",{position:[1,2,0],rotation:[20,5,35],scale:[0.5,0.75,1]}],["b",{position:[-2,0.5,1],rotation:[-10,30,5],scale:[1.2,0.8,0.7]}],["c",{position:[-5,3,2],rotation:[5,-20,10],scale:[1,1,1]}]];
    for(const [id,transform] of transforms){
      const result=executeThreeDStudioCommand(scene,{type:"setTransform",id,transform});if(!result.ok)throw new Error(result.error.message);scene=result.document;
    }
    const before=calculateWorldTransforms(scene.objects);
    const grouped=executeThreeDStudioCommand(scene,{type:"group",ids:["initial-group","c"],id:"outer-group"});
    expect(grouped.ok).toBe(true);if(!grouped.ok)return;
    const after=calculateWorldTransforms(grouped.document.objects);
    for(const id of ["a","b","c","initial-group"]){
      const expected=before.get(id)!.elements,actual=after.get(id)!.elements;
      expect(actual.every((value,index)=>Math.abs(value-expected[index]!)<1e-5),`${id} world matrix`).toBe(true);
    }
    expect(grouped.document.objects.find(object=>object.id==="initial-group")?.parentId).toBe("outer-group");
    expect(grouped.document.objects.find(object=>object.id==="a")?.parentId).toBe("initial-group");
  });

  it("duplicates group descendants and preserves transforms when reparenting", () => {
    let scene=createSceneDocument("Duplicate hierarchy","duplicate-group-test");
    for(const id of ["child-a","child-b"]){const result=executeThreeDStudioCommand(scene,{type:"createPrimitive",primitive:"box",id});if(!result.ok)throw new Error(result.error.message);scene=result.document;}
    const grouped=executeThreeDStudioCommand(scene,{type:"group",ids:["child-a","child-b"],id:"source-group"});
    if(!grouped.ok)throw new Error(grouped.error.message);
    scene=grouped.document;
    const transformed=executeThreeDStudioCommand(scene,{type:"setTransform",id:"source-group",transform:{position:[3,2,1],rotation:[10,20,30],scale:[2,2,2]}});
    if(!transformed.ok)throw new Error(transformed.error.message);
    scene=transformed.document;
    const duplicated=executeThreeDStudioCommand(scene,{type:"duplicate",ids:["source-group"]});
    expect(duplicated.ok).toBe(true);if(!duplicated.ok)return;
    expect(duplicated.affectedIds).toHaveLength(3);
    const duplicateGroup=duplicated.document.objects.find(object=>duplicated.affectedIds.includes(object.id)&&object.kind==="group");
    expect(duplicated.document.objects.filter(object=>object.parentId===duplicateGroup?.id)).toHaveLength(2);

    const source=duplicated.document.objects;
    const worldBefore=calculateWorldTransforms(source);
    const moved=reparentPreservingWorldTransforms(source,["child-a"],duplicateGroup!.id);
    const worldAfter=calculateWorldTransforms(moved);
    expect(worldAfter.get("child-a")!.elements.every((value,index)=>Math.abs(value-worldBefore.get("child-a")!.elements[index]!)<1e-5)).toBe(true);
    expect(moved.find(object=>object.id==="child-a")?.parentId).toBe(duplicateGroup!.id);
  });

  it("uses degree rotations consistently and rejects unrepresentable hierarchy shear", () => {
    const makeObject=(id:string,parentId:string|null,position:[number,number,number],rotation:[number,number,number],scale:[number,number,number],kind:"group"|"mesh"="group")=>({id,name:id,kind,parentId,visible:true,position,rotation,scale,...(kind==="mesh"?{geometry:{kind:"box" as const,width:1,height:1,depth:1},materialId:"mat-default"}:{})});
    const objects=[makeObject("parent",null,[4,0,0],[0,0,90],[2,2,2]),makeObject("target",null,[-2,1,0],[0,45,0],[0.5,0.5,0.5]),makeObject("object","parent",[1,0,0],[0,0,0],[1,1,1],"mesh")];
    const original=calculateWorldTransforms(objects).get("object")!;
    expect(new THREE.Vector3().setFromMatrixPosition(original).toArray()).toEqual(expect.arrayContaining([4,2,0]));
    const moved=reparentPreservingWorldTransforms(objects,["object"],"target");
    const actual=calculateWorldTransforms(moved).get("object")!.elements;
    expect(actual.every((value,index)=>Math.abs(value-original.elements[index]!)<1e-5)).toBe(true);
    const delta=new THREE.Matrix4().makeTranslation(1,0,0);
    expect(applyWorldDeltaToLocalTransform(original,calculateWorldTransforms(objects).get("parent")!,delta).position).toHaveLength(3);
    const sheared=[makeObject("nonuniform-parent",null,[0,0,0],[0,0,45],[2,1,1]),makeObject("child","nonuniform-parent",[1,0,0],[0,0,30],[1,1,1],"mesh")];
    expect(()=>reparentPreservingWorldTransforms(sheared,["child"],null)).toThrow(/shear/);
  });

  it("rejects a multi-object world transform atomically when one parent would introduce shear", () => {
    const objects=[
      {id:"scaled-parent",parentId:null,position:[0,0,0] as [number,number,number],rotation:[0,0,0] as [number,number,number],scale:[2,1,1] as [number,number,number]},
      {id:"nested-object",parentId:"scaled-parent",position:[1,0,0] as [number,number,number],rotation:[0,0,0] as [number,number,number],scale:[1,1,1] as [number,number,number]},
      {id:"independent-object",parentId:null,position:[-2,0,0] as [number,number,number],rotation:[0,0,0] as [number,number,number],scale:[1,1,1] as [number,number,number]},
    ];
    const before=structuredClone(objects);
    const rotation=new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(35));
    expect(()=>applyWorldDeltaToRoots(objects,["nested-object","independent-object"],rotation)).toThrow(/shear/);
    expect(objects).toEqual(before);
  });

  it("reorders objects only among siblings and rejects movement past sibling boundaries", () => {
    let scene = createSceneDocument("Order","order-test");
    for (const [id,name] of [["first","First"],["second","Second"],["third","Third"]] as const) {
      const result = executeThreeDStudioCommand(scene,{type:"createPrimitive",primitive:"box",id,name});
      if (!result.ok) throw new Error(result.error.message);
      scene = result.document;
    }
    const moved = executeThreeDStudioCommand(scene,{type:"reorder",id:"third",direction:"up"});
    expect(moved.ok && moved.document.objects.map(object=>object.id)).toEqual(["first","third","second"]);
    if (!moved.ok) return;
    const movedAgain = executeThreeDStudioCommand(moved.document,{type:"reorder",id:"third",direction:"up"});
    expect(movedAgain.ok && movedAgain.document.objects.map(object=>object.id)).toEqual(["third","first","second"]);
    if (!movedAgain.ok) return;
    expect(executeThreeDStudioCommand(movedAgain.document,{type:"reorder",id:"third",direction:"up"})).toMatchObject({ok:false,error:{code:"invalid_command"}});
  });

  it("moves vertices and performs face extrusion, deletion, and subdivision", () => {
    const scene = createSceneDocument("Edit","edit-test");
    const created = executeThreeDStudioCommand(scene,{ type:"createPrimitive",primitive:"box",id:"box-edit" });
    if (!created.ok) throw new Error(created.error.message);
    const topology = geometryToTopology(created.document.objects[0]!.geometry!);
    let meshDoc = { ...created.document, objects:created.document.objects.map(object => ({ ...object, geometry:object.id === "box-edit" ? topology : object.geometry })) };
    let result = executeThreeDStudioCommand(meshDoc,{ type:"moveVertices",id:"box-edit",indices:[0],delta:[0,0.25,0] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.objects[0]!.geometry?.kind === "mesh" && result.document.objects[0]!.geometry.vertices[0]?.[1]).toBe(-0.25);
    result = executeThreeDStudioCommand(result.document,{ type:"extrudeFaces",id:"box-edit",indices:[3],distance:0.5 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const extruded = result.document.objects[0]!.geometry;
    expect(extruded?.kind === "mesh" && extruded.faces.length).toBe(10);
    result = executeThreeDStudioCommand(result.document,{ type:"subdivideFaces",id:"box-edit",indices:[0] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.objects[0]!.geometry?.kind === "mesh" && result.document.objects[0]!.geometry.faces.length).toBe(13);
    result = executeThreeDStudioCommand(result.document,{ type:"deleteFaces",id:"box-edit",indices:[0] });
    expect(result.ok).toBe(true);
  });

  it("returns structured errors and allows programmatic scene inspection", () => {
    const bad = executeThreeDStudioCommand(createSceneDocument(),{ type:"rename",id:"missing",name:"Nope" });
    expect(bad).toMatchObject({ ok:false,error:{ code:"not_found" } });
    const scene = createRoomDemoScene("agent-room");
    expect(threeDStudioAgentApi.inspect(scene).objects.length).toBe(scene.objects.length);
    expect(threeDStudioAgentApi.execute(scene,{ type:"createPrimitive",primitive:"sphere",id:"agent-sphere" })).toMatchObject({ ok:true,affectedIds:["agent-sphere"] });
  });

  it("supports agent selection and atomic, undoable command transactions", () => {
    const scene=createSceneDocument("Agent scene","agent-transaction");
    const created=threeDStudioAgentApi.transaction(scene,[
      {type:"createPrimitive",primitive:"box",id:"agent-box"},
      {type:"createLight",light:"pointLight",id:"agent-light"},
      {type:"createCamera",id:"agent-camera"},
      {type:"setTransform",id:"agent-box",transform:{position:[1,2,3]}},
      {type:"setLight",id:"agent-light",light:{intensity:2,distance:12}},
      {type:"setCamera",id:"agent-camera",camera:{projection:"orthographic",zoom:2}},
      {type:"setSceneSettings",settings:{background:"#102030",activeCamera:{position:[2,3,4],fov:52}}},
    ]);
    expect(created.ok).toBe(true);
    if(!created.ok)return;
    expect(threeDStudioAgentApi.select(created.document,["agent-box","agent-light"]).selectedIds).toEqual(["agent-box","agent-light"]);
    expect(created.document.objects.find(object=>object.id==="agent-light")?.light).toMatchObject({intensity:2,distance:12});
    expect(created.document.objects.find(object=>object.id==="agent-camera")?.camera).toMatchObject({projection:"orthographic",zoom:2});
    expect(created.document.settings.activeCamera.position).toEqual([2,3,4]);
    const rollback=threeDStudioAgentApi.transaction(created.document,[
      {type:"rename",id:"agent-box",name:"Changed"},
      {type:"delete",ids:["missing-object"]},
    ]);
    expect(rollback).toMatchObject({ok:false,failedCommandIndex:1,error:{code:"not_found"}});
    expect(threeDStudioAgentApi.inspect(created.undoSnapshot).objects).toHaveLength(0);
    expect(created.document.objects.find(object=>object.id==="agent-box")?.name).toBe("Box");
  });
});
