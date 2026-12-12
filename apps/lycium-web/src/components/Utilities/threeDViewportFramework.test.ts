import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { applyWorldDeltaToLocalTransform, calculateWorldTransforms, reparentPreservingWorldTransforms, type TransformNode } from "./threeDStudioTransforms";

type AssemblyPart=TransformNode&{label:string;category:"frame"|"joint"};

describe("model-independent 3D interaction primitives",()=>{
  it("supports a consumer-owned hierarchy without a Studio document",()=>{
    const parts:AssemblyPart[]=[
      {id:"arm",label:"Arm",category:"frame",parentId:null,position:[2,0,0],rotation:[0,0,90],scale:[1,1,1]},
      {id:"joint",label:"Joint",category:"joint",parentId:"arm",position:[1,0,0],rotation:[0,0,0],scale:[1,1,1]},
    ];
    const world=calculateWorldTransforms(parts).get("joint")!;
    expect(new THREE.Vector3().setFromMatrixPosition(world).toArray()).toEqual([2,1,0]);
    const moved=reparentPreservingWorldTransforms(parts,["joint"],null);
    expect(moved.find(part=>part.id==="joint")?.label).toBe("Joint");
    expect(moved.find(part=>part.id==="joint")?.parentId).toBeNull();
    const restored=calculateWorldTransforms(moved).get("joint")!.elements;
    expect(restored.every((value,index)=>Math.abs(value-world.elements[index]!)<1e-6)).toBe(true);
  });

  it("applies world-space motion through a transformed parent",()=>{
    const parent=new THREE.Matrix4().compose(new THREE.Vector3(3,0,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,Math.PI/2)),new THREE.Vector3(2,2,2));
    const initialWorld=new THREE.Matrix4().makeTranslation(3,2,0),delta=new THREE.Matrix4().makeTranslation(0,1,0);
    const local=applyWorldDeltaToLocalTransform(initialWorld,parent,delta);
    const actual=new THREE.Matrix4().compose(new THREE.Vector3(...local.position),new THREE.Quaternion().setFromEuler(new THREE.Euler(...local.rotation.map(THREE.MathUtils.degToRad) as [number,number,number])),new THREE.Vector3(...local.scale));
    const result=parent.clone().multiply(actual).elements,expected=delta.multiply(initialWorld).elements;
    expect(result.every((value,index)=>Math.abs(value-expected[index]!)<1e-6)).toBe(true);
  });
});
