import { describe, expect, it } from "vitest";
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
