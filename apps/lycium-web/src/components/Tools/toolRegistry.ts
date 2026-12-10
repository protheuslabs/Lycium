import { Activity, Atom, AudioLines, BookOpenCheck, FlaskConical, Hexagon, Layers3, Mic, PenTool, Presentation, CircleDot } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { UTILITY_REGISTRY } from "../Utilities/utilityRegistry";

export type ToolClassification = "studio" | "utility";
export type StudioEntry = { id: string; name: string; description: string; subject: string; route: string; classification: "studio"; icon: LucideIcon };

export const STUDIO_REGISTRY: StudioEntry[] = [
  { id: "orvane", name: "Orvane", description: "Graph functions, datasets, and regression models.", subject: "Mathematics", route: "/tools/graph", classification: "studio", icon: Activity },
  { id: "flashcards", name: "Flashcards", description: "Create study decks and practice recall.", subject: "Study", route: "/tools/flashcards", classification: "studio", icon: Layers3 },
  { id: "molecule", name: "Molecule Studio", description: "Construct Lewis structures and explore molecular properties.", subject: "Chemistry", route: "/tools/molecule", classification: "studio", icon: Hexagon },
  { id: "periodic-table", name: "Periodic Table", description: "Explore elements, electron configurations, and periodic trends.", subject: "Chemistry", route: "/tools/periodic-table", classification: "studio", icon: Atom },
  { id: "atom", name: "Atom Studio", description: "Construct atoms, isotopes, ions, and orbital diagrams.", subject: "Chemistry", route: "/tools/atom", classification: "studio", icon: Atom },
  { id: "reaction", name: "Reaction Studio", description: "Balance equations and explore stoichiometry.", subject: "Chemistry", route: "/tools/reaction", classification: "studio", icon: FlaskConical },
  { id: "particle", name: "Particle Studio", description: "Explore gas motion, diffusion, temperature, and pressure.", subject: "Chemistry", route: "/tools/particle", classification: "studio", icon: CircleDot },
  { id: "blackboard", name: "Blackboard", description: "Draw and arrange scientific illustrations.", subject: "Creative", route: "/tools/blackboard", classification: "studio", icon: PenTool },
  { id: "slideshow", name: "Slideshow", description: "Build presentations with scientific illustrations.", subject: "Creative", route: "/tools/slideshow", classification: "studio", icon: Presentation },
  { id: "practice", name: "Practice Studio", description: "Build focused practice sessions.", subject: "Learning", route: "/tools/practice", classification: "studio", icon: BookOpenCheck },
  { id: "text-to-speech-reader", name: "Speech Studio", description: "Produce long-form neural narration with on-device voices and downloadable audio.", subject: "Audio", route: "/tools/speech", classification: "studio", icon: AudioLines },
  { id: "transcription-studio", name: "Transcription Studio", description: "Transcribe lectures and voice notes locally with Whisper ONNX.", subject: "Audio", route: "/tools/transcribe", classification: "studio", icon: Mic },
];

export const UTILITY_ENTRIES = UTILITY_REGISTRY.map(item => ({ ...item, classification: "utility" as const }));
export const TOOL_REGISTRY = [...STUDIO_REGISTRY, ...UTILITY_ENTRIES];

export function getToolClassification(id: string): ToolClassification | null {
  return TOOL_REGISTRY.find(tool => tool.id === id)?.classification ?? null;
}
