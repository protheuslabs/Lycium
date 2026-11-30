import { describe, expect, it } from "vitest";
import { BlackboardApi } from "./blackboardApi";
import { createInstrumentSnapshot } from "./instrumentSnapshots";
import { parseBlackboard } from "./blackboardModel";

describe("Blackboard programmatic API",()=>{
  it("builds and serializes an educational diagram without pointer simulation",()=>{
    const api=new BlackboardApi();
    const title=api.createObject("text",{x:-250,y:-210,width:500,height:50,text:"Conservation of matter",style:{fontSize:34,textAlign:"center"}});
    const equation=api.createObject("equation",{x:-150,y:150,width:300,height:50,latex:"2H_2 + O_2 \\rightarrow 2H_2O",style:{fontSize:28,textAlign:"center"}});
    const arrow=api.createObject("arrow",{x:-80,y:30,width:160,height:0,points:[{x:0,y:0},{x:160,y:0}]});
    const molecule=createInstrumentSnapshot("molecule",{x:-320,y:-120});
    const reaction=createInstrumentSnapshot("reaction",{x:100,y:-100});
    const document=api.getDocument();
    document.assets.push(molecule.asset,reaction.asset);
    const withAssets=new BlackboardApi(document);
    const left=withAssets.createObject("instrument",{...molecule.object,x:-320,y:-120});
    const right=withAssets.createObject("instrument",{...reaction.object,x:100,y:-100});
    const grouped=withAssets.executeBatch([{operation:"groupObjects",ids:[title,equation,arrow,left,right]}]);
    expect(grouped.ok).toBe(true);
    expect(withAssets.getBounds()).not.toBeNull();
    const restored=parseBlackboard(JSON.parse(withAssets.serialize()));
    expect(restored.objects).toHaveLength(5);
    expect(restored.assets).toHaveLength(2);
  });
});
