import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import ParticleStudio from "../../../components/Particle/ParticleStudio";
import ToolFrame from "../../../components/Tools/ToolFrame";
import StandaloneStudioShell from "../../../components/Tools/StandaloneStudioShell";

export const metadata: Metadata = withToolRobots("particle", { title: "Particle Studio | Lycium", description: "Explore two-dimensional gas motion, elastic collisions, diffusion, temperature, and pressure through a configurable scientific simulation." });

export default function ParticleStudioPage() {
  return <StandaloneStudioShell toolId="particle"><div className="particle-page"><main><ToolFrame fill><ParticleStudio mode="standalone"/></ToolFrame></main></div></StandaloneStudioShell>;
}
