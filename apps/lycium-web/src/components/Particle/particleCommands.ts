import type { ParticlePopulation } from "./particleModel";
import { advanceParticleSimulation, initializeParticleSimulation, setParticleDivider, setParticleTemperature, type ParticleSimulationState } from "./particlePhysics";
import type { ParticleStudioDocument } from "./particleModel";

export type ParticleCommand =
  | { type: "play" | "pause" | "reset" }
  | { type: "advance"; steps: number }
  | { type: "set-divider"; enabled: boolean }
  | { type: "set-temperature"; temperature: number; populationId?: string }
  | { type: "set-measurements"; visible: boolean }
  | { type: "set-velocity-vectors"; visible: boolean };

export function parseParticleCommand(value: unknown): ParticleCommand {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Particle cue must be an operation object.");
  const item=value as Record<string,unknown>;
  if (item.type === "play" || item.type === "pause" || item.type === "reset") { if (Object.keys(item).length !== 1) throw new Error("Particle playback command has unsupported fields."); return { type:item.type }; }
  if (item.type === "advance" && Number.isInteger(item.steps) && Number(item.steps)>=0 && Number(item.steps)<=100_000 && Object.keys(item).length===2) return { type:"advance",steps:Number(item.steps) };
  if (item.type === "set-divider" && typeof item.enabled === "boolean" && Object.keys(item).length===2) return {type:"set-divider",enabled:item.enabled};
  if (item.type === "set-temperature" && Number.isFinite(item.temperature) && Number(item.temperature)>=0 && Number(item.temperature)<=50 && (item.populationId===undefined || typeof item.populationId==="string") && Object.keys(item).every(key=>["type","temperature","populationId"].includes(key))) return {type:"set-temperature",temperature:Number(item.temperature),...(item.populationId?{populationId:item.populationId as string}:{})};
  if ((item.type === "set-measurements" || item.type === "set-velocity-vectors") && typeof item.visible === "boolean" && Object.keys(item).length===2) return item as ParticleCommand;
  throw new Error("Particle cue operation is unsupported or outside validated bounds.");
}

export function applyParticleCommand(document: ParticleStudioDocument, state: ParticleSimulationState, command: ParticleCommand, populations: readonly ParticlePopulation[]) {
  switch(command.type) {
    case "advance": return advanceParticleSimulation(state,command.steps);
    case "set-divider": return setParticleDivider(state,command.enabled);
    case "set-temperature": return setParticleTemperature(state,populations,command.temperature,command.populationId);
    case "reset": return initializeParticleSimulation(document);
    default: return state;
  }
}
