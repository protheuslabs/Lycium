import { UTILITY_REGISTRY } from "../Utilities/utilityRegistry";

export type ToolClassification = "studio" | "utility";
export type StudioEntry = { id: string; name: string; description: string; subject: string; route: string; classification: "studio" };

export const STUDIO_REGISTRY: StudioEntry[] = [
  { id: "orvane", name: "Orvane", description: "Graph functions, datasets, and regression models.", subject: "Mathematics", route: "/tools/graph", classification: "studio" },
  { id: "flashcards", name: "Flashcards", description: "Create study decks and practice recall.", subject: "Study", route: "/tools/flashcards", classification: "studio" },
  { id: "molecule", name: "Molecule Studio", description: "Construct Lewis structures and explore molecular properties.", subject: "Chemistry", route: "/tools/molecule", classification: "studio" },
  { id: "periodic-table", name: "Periodic Table", description: "Explore elements, electron configurations, and periodic trends.", subject: "Chemistry", route: "/tools/periodic-table", classification: "studio" },
  { id: "atom", name: "Atom Studio", description: "Construct atoms, isotopes, ions, and orbital diagrams.", subject: "Chemistry", route: "/tools/atom", classification: "studio" },
  { id: "reaction", name: "Reaction Studio", description: "Balance equations and explore stoichiometry.", subject: "Chemistry", route: "/tools/reaction", classification: "studio" },
  { id: "blackboard", name: "Blackboard", description: "Draw and arrange scientific illustrations.", subject: "Creative", route: "/tools/blackboard", classification: "studio" },
  { id: "slideshow", name: "Slideshow", description: "Build presentations with scientific illustrations.", subject: "Creative", route: "/tools/slideshow", classification: "studio" },
  { id: "practice", name: "Practice Studio", description: "Build focused practice sessions.", subject: "Learning", route: "/tools/practice", classification: "studio" },
];

export const UTILITY_ENTRIES = UTILITY_REGISTRY.map(item => ({ ...item, classification: "utility" as const }));
export const TOOL_REGISTRY = [...STUDIO_REGISTRY, ...UTILITY_ENTRIES];

export function getToolClassification(id: string): ToolClassification | null {
  return TOOL_REGISTRY.find(tool => tool.id === id)?.classification ?? null;
}
