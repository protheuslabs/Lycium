import { describe, expect, it } from "vitest";
import { diffMolecules } from "./moleculeTransition";
import type { MoleculeDocument } from "./moleculeModel";
const doc=(atoms:MoleculeDocument["atoms"],bonds:MoleculeDocument["bonds"]=[]):MoleculeDocument=>({version:1,atoms,bonds});
describe("molecule transition diff",()=>{
 it("treats reused IDs with new elements as exits and entries",()=>{
  const a=doc([{id:"a",element:"O",x:0,y:0,formalCharge:0,lonePairs:0},{id:"b",element:"H",x:1,y:0,formalCharge:0,lonePairs:0}],[{id:"ab",source:"a",target:"b",order:1}]);
  const b=doc([{id:"a",element:"N",x:0,y:0,formalCharge:0,lonePairs:0},{id:"b",element:"H",x:2,y:0,formalCharge:0,lonePairs:0}],[{id:"ab",source:"a",target:"b",order:2}]);
  const result=diffMolecules(a,b); expect(result.atoms.filter(x=>x.id==="a").map(x=>x.kind)).toEqual(["exit","enter"]); expect(result.bonds).toEqual(expect.arrayContaining([expect.objectContaining({kind:"exit",fromOrder:1,toOrder:0}),expect.objectContaining({kind:"enter",fromOrder:0,toOrder:2})]));
 });
 it("compares bond orders when both endpoint identities remain stable",()=>{
  const a=doc([{id:"a",element:"O",x:0,y:0,formalCharge:0,lonePairs:0},{id:"b",element:"C",x:1,y:0,formalCharge:0,lonePairs:0}],[{id:"ab",source:"a",target:"b",order:1}]);
  const b=doc([{id:"a",element:"O",x:0,y:0,formalCharge:0,lonePairs:0},{id:"b",element:"C",x:1,y:0,formalCharge:0,lonePairs:0}],[{id:"ab",source:"a",target:"b",order:2}]);
  expect(diffMolecules(a,b).bonds[0]).toMatchObject({kind:"change",fromOrder:1,toOrder:2});
 });
 it("describes atom entry, removal, movement, and attached bond exits",()=>{
  const before=doc([{id:"o",element:"O",x:0,y:0,formalCharge:0,lonePairs:2},{id:"h",element:"H",x:1,y:0,formalCharge:0,lonePairs:0}],[{id:"oh",source:"o",target:"h",order:1}]);
  const after=doc([{id:"o",element:"O",x:4,y:3,formalCharge:0,lonePairs:2},{id:"n",element:"N",x:8,y:3,formalCharge:0,lonePairs:1}],[{id:"on",source:"o",target:"n",order:1}]);
  const result=diffMolecules(before,after);
  expect(result.atoms.find(atom=>atom.id==="o")?.kind).toBe("move");
  expect(result.atoms.find(atom=>atom.id==="h")?.kind).toBe("exit");
  expect(result.atoms.find(atom=>atom.id==="n")?.kind).toBe("enter");
  expect(result.bonds).toEqual(expect.arrayContaining([expect.objectContaining({id:"exit:oh",kind:"exit"}),expect.objectContaining({id:"on",kind:"enter"})]));
 });
 it("rejects invalid explicit maps",()=>{expect(()=>diffMolecules(doc([{id:"a",element:"O",x:0,y:0,formalCharge:0,lonePairs:0}]),doc([{id:"b",element:"H",x:0,y:0,formalCharge:0,lonePairs:0}]),{a:"b"})).toThrow(/same-element/);});
 it("carries charge and lone-pair endpoints for a midpoint annotation change",()=>{
  const before=doc([{id:"o",element:"O",x:0,y:0,formalCharge:0,lonePairs:2}]);
  const after=doc([{id:"o",element:"O",x:8,y:4,formalCharge:1,lonePairs:1}]);
  expect(diffMolecules(before,after).atoms[0]).toMatchObject({fromFormalCharge:0,toFormalCharge:1,fromLonePairs:2,toLonePairs:1});
 });
});
