import type { ComponentType } from "react";
import { Atom, Calculator, Ruler } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ScientificCalculator from "./ScientificCalculator";
import UnitConverter from "./UnitConverter";
import ElementLookup from "./ElementLookup";
import type { UnitCategory } from "./utilityModel";

export type UtilityComponentProps = {
  initialInput?: string;
  initialCategory?: UnitCategory;
  onResult?: (value: string) => void;
};

export type UtilityEntry = {
  id: string;
  name: string;
  description: string;
  subject: string;
  route: string;
  icon: LucideIcon;
  component: ComponentType<UtilityComponentProps>;
  recommendations: string[];
};

export const UTILITY_REGISTRY: UtilityEntry[] = [
  { id: "scientific-calculator", name: "Scientific Calculator", description: "Evaluate expressions, powers, roots, and trigonometric functions.", subject: "Mathematics", route: "/utilities/scientific-calculator", icon: Calculator, component: ScientificCalculator, recommendations: ["orvane", "reaction", "molecule", "atom", "practice"] },
  { id: "unit-converter", name: "Unit Converter", description: "Convert common scientific and everyday measurements.", subject: "Science", route: "/utilities/unit-converter", icon: Ruler, component: UnitConverter, recommendations: ["orvane", "reaction", "molecule"] },
  { id: "element-lookup", name: "Element Lookup", description: "Look up atomic numbers, weights, groups, and periods.", subject: "Chemistry", route: "/utilities/element-lookup", icon: Atom, component: ElementLookup, recommendations: ["reaction", "molecule", "atom", "periodic-table"] },
];

export function getUtility(id: string): UtilityEntry | undefined {
  return UTILITY_REGISTRY.find(item => item.id === id);
}

export function getContextualUtilityIds(contextIds: readonly string[]): string[] {
  const contexts = new Set(contextIds);
  return UTILITY_REGISTRY.filter(item => item.recommendations.some(context => contexts.has(context))).map(item => item.id);
}

export const utilityStaticParams = UTILITY_REGISTRY.map(item => ({ utilityId: item.id }));
