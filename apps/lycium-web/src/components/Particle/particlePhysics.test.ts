import { describe, expect, it } from "vitest";
import { createParticleDocument, parseParticleDocument, PARTICLE_PRESETS, instantiateParticlePreset, nextParticlePopulation } from "./particleModel";
import { advanceParticleSimulation, initializeParticleSimulation, particleKineticEnergy, particleMeasurements, particleMomentum, resizeParticleContainer, setParticleDivider, setParticleTemperature } from "./particlePhysics";
import { appendParticleHistorySample } from "./ParticleMeasurementChart";

const close = (a:number,b:number,tolerance=1e-8)=>expect(Math.abs(a-b)).toBeLessThanOrEqual(tolerance);

describe("Particle Studio document and deterministic physics",()=>{
  it("reproduces seeded non-overlapping populations and target kinetic temperature",()=>{
    const doc=createParticleDocument("Seeded",{seed:"test-seed",populations:[{id:"gas",name:"Gas",color:"#3982d1",count:40,radius:5,mass:2,temperature:4,placement:"random"}]});
    const a=initializeParticleSimulation(doc),b=initializeParticleSimulation(doc);
    expect(a.particles).toEqual(b.particles);
    expect(a.particles.map(p=>p.id)).toEqual(Array.from({length:40},(_,i)=>`gas-${i+1}`));
    for(let i=0;i<a.particles.length;i++)for(let j=i+1;j<a.particles.length;j++)expect(Math.hypot(a.particles[i]!.x-a.particles[j]!.x,a.particles[i]!.y-a.particles[j]!.y)).toBeGreaterThanOrEqual(10-1e-7);
    close(particleMeasurements(a,doc.populations).kineticTemperature,4,1e-8);
  });

  it("conserves momentum and kinetic energy in an equal-mass elastic collision",()=>{
    const base=PARTICLE_PRESETS.find(item=>item.id==="elastic-collision")!;
    const doc=parseParticleDocument({...base,populations:[{...base.populations[0]!,mass:1},{...base.populations[1]!,mass:1}]});
    const initial=initializeParticleSimulation(doc),result=advanceParticleSimulation(initial,1300);
    close(particleMomentum(initial).x,particleMomentum(result).x,1e-8);close(particleMomentum(initial).y,particleMomentum(result).y,1e-8);
    close(particleKineticEnergy(initial),particleKineticEnergy(result),1e-7);
    close(result.particles[0]!.vx,0,.04);close(result.particles[1]!.vx,5,.04);
  });

  it("conserves momentum and kinetic energy for an unequal-mass head-on collision",()=>{
    const doc=PARTICLE_PRESETS.find(item=>item.id==="elastic-collision")!,initial=initializeParticleSimulation(doc),result=advanceParticleSimulation(initial,1300);
    close(particleMomentum(initial).x,particleMomentum(result).x,1e-8);close(particleKineticEnergy(initial),particleKineticEnergy(result),1e-7);
    close(result.particles[0]!.vx,-2.5,.04);close(result.particles[1]!.vx,2.5,.04);
  });

  it("reflects at outer walls and measures pressure from exterior-wall momentum transfer",()=>{
    const base=createParticleDocument("Wall",{populations:[{id:"one",name:"One",color:"#3982d1",count:1,radius:5,mass:2,temperature:0,placement:"random"}],initialParticles:[{id:"wall-test",populationId:"one",x:894,y:280,vx:8,vy:0}]});
    const bounced=advanceParticleSimulation(initializeParticleSimulation(base),20);
    expect(bounced.particles[0]!.vx).toBeLessThan(0);expect(bounced.particles[0]!.x).toBeLessThanOrEqual(895);
    const measured=advanceParticleSimulation(bounced,70);
    expect(particleMeasurements(measured,base.populations).pressure2D).toBeGreaterThan(0);
  });

  it("blocks divider crossings, removes the divider without replacing identities, and preserves the current positions",()=>{
    const doc=PARTICLE_PRESETS.find(item=>item.id==="diffusion")!,state=initializeParticleSimulation(doc),ids=state.particles.map(p=>p.id),positions=state.particles.map(p=>[p.x,p.y]);
    const open=setParticleDivider(state,false);
    expect(open.particles.map(p=>p.id)).toEqual(ids);expect(open.particles.map(p=>[p.x,p.y])).toEqual(positions);
    const stable=setParticleDivider(open,true);
    for(const p of stable.particles)expect(Math.abs(p.x-stable.divider.x)).toBeGreaterThanOrEqual(p.radius-1e-8);
  });

  it("does not tunnel through a narrow divider opening",()=>{
    const base=createParticleDocument("Divider",{container:{width:900,height:560},divider:{enabled:true,x:450,gap:0},populations:[{id:"gas",name:"Gas",color:"#3982d1",count:1,radius:5,mass:1,temperature:0,placement:"left"}],initialParticles:[{id:"approaching",populationId:"gas",x:444,y:80,vx:18,vy:0}]});
    let state=initializeParticleSimulation(base);for(let i=0;i<100;i++)state=advanceParticleSimulation(state,1);
    expect(state.particles[0]!.x).toBeLessThan(450);expect(state.particles[0]!.vx).toBeLessThan(0);
  });

  it("resets from its seed, supports temperature intervention and clamps resized boundaries",()=>{
    const doc=PARTICLE_PRESETS[0]!,initial=initializeParticleSimulation(doc),heated=setParticleTemperature(initial,doc.populations,8);
    close(particleMeasurements(heated,doc.populations).kineticTemperature,8,1e-8);
    const resized=resizeParticleContainer(heated,360);expect(resized.particles.every(p=>p.x>=p.radius&&p.x<=360-p.radius)).toBe(true);
    expect(initializeParticleSimulation(doc).particles).toEqual(initial.particles);
    expect(()=>setParticleTemperature(initial,doc.populations,51)).toThrow();
  });

  it("validates explicit configurations, population counts, overlaps, and deterministic step bounds",()=>{
    const preset=PARTICLE_PRESETS.find(item=>item.id==="elastic-collision")!;
    expect(parseParticleDocument(preset)).toEqual(preset);
    expect(()=>parseParticleDocument({...preset,initialParticles:[...preset.initialParticles!,{...preset.initialParticles![0]!,id:"extra"}]})).toThrow();
    expect(()=>parseParticleDocument({...preset,initialParticles:preset.initialParticles!.map((p,i)=>i===1?{...p,x:420}:p)})).toThrow(/overlap/);
    expect(()=>advanceParticleSimulation(initializeParticleSimulation(preset),1.5)).toThrow();
    expect(parseParticleDocument(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
    expect(()=>parseParticleDocument({...preset,initialParticles:preset.initialParticles!.map((p,i)=>i===0?{...p,x:0}:p)})).toThrow(/initial particle state/);
  });

  it("remains finite and within the container over a representative seeded run",()=>{
    const doc=PARTICLE_PRESETS.find(item=>item.id==="diffusion")!;let state=initializeParticleSimulation(doc);
    for(let i=0;i<600;i++)state=advanceParticleSimulation(state,1);
    expect(state.particles).toHaveLength(110);
    expect(state.particles.every(p=>[p.x,p.y,p.vx,p.vy].every(Number.isFinite)&&p.x>=p.radius&&p.x<=state.width-p.radius&&p.y>=p.radius&&p.y<=state.height-p.radius)).toBe(true);
  });

  it("maintains a bounded non-duplicating measurement history buffer",()=>{
    let samples = appendParticleHistorySample([], { elapsed: 0, pressure2D: 0, kineticTemperature: 3, meanSpeed: 2, totalKineticEnergy: 100, numberDensity: 0.01 }, 3);
    samples = appendParticleHistorySample(samples, { elapsed: 0, pressure2D: 0.1, kineticTemperature: 3, meanSpeed: 2, totalKineticEnergy: 100, numberDensity: 0.01 }, 3);
    expect(samples).toHaveLength(1);
    expect(samples[0]!.pressure2D).toBe(0.1);
    samples = appendParticleHistorySample(samples, { elapsed: 1, pressure2D: 0.2, kineticTemperature: 3, meanSpeed: 2, totalKineticEnergy: 100, numberDensity: 0.01 }, 3);
    samples = appendParticleHistorySample(samples, { elapsed: 2, pressure2D: 0.3, kineticTemperature: 3, meanSpeed: 2, totalKineticEnergy: 100, numberDensity: 0.01 }, 3);
    samples = appendParticleHistorySample(samples, { elapsed: 3, pressure2D: 0.4, kineticTemperature: 3, meanSpeed: 2, totalKineticEnergy: 100, numberDensity: 0.01 }, 3);
    expect(samples).toHaveLength(3);
    expect(samples.map(s => s.elapsed)).toEqual([1, 2, 3]);
  });
});

it("creates distinct experiments from the same preset with identical seeded physics",()=>{
  const preset=PARTICLE_PRESETS[0]!, first=instantiateParticlePreset(preset), second=instantiateParticlePreset(preset);
  expect(first.id).not.toBe(second.id);
  expect(first.id).not.toBe(preset.id);
  expect(initializeParticleSimulation(first).particles).toEqual(initializeParticleSimulation(second).particles);
});
it("allocates a unique population identity after a middle population is removed",()=>{
  const original=PARTICLE_PRESETS[0]!.populations[0]!;
  const populations=[original,{...original,id:"population-3",count:10}];
  const next=nextParticlePopulation(populations);
  expect(next.id).toBe("population-4");
  expect(()=>parseParticleDocument({...PARTICLE_PRESETS[0],populations:[...populations,next]})).not.toThrow();
});
