import type { ComponentType } from "react";
import { Activity, Atom, Calculator, Ruler, FlaskConical, Scale, Percent, Divide, Sigma, Superscript, SquareFunction, Triangle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ScientificCalculator from "./ScientificCalculator";
import UnitConverter from "./UnitConverter";
import ElementLookup from "./ElementLookup";
import type { UnitCategory } from "./utilityModel";
import { DilutionUtility, EquationBalancerUtility, MolarMassUtility, MolarityUtility, MoleMassUtility } from "./ChemistryUtilities";
import { FractionCalculatorUtility, PercentageCalculatorUtility, QuadraticSolverUtility, ScientificNotationUtility, SignificantFiguresUtility } from "./MathUtilities";
import { DescriptiveStatisticsUtility, MatrixCalculatorUtility, ProbabilityDistributionUtility, SimultaneousEquationUtility, VectorCalculatorUtility } from "./MathAnalysisUtilities";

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
  { id: "molar-mass", name: "Molar Mass", description: "Calculate a compound’s molar mass from its chemical formula.", subject: "Chemistry", route: "/utilities/molar-mass", icon: Scale, component: MolarMassUtility, recommendations: ["reaction", "molecule"] },
  { id: "mole-mass", name: "Mole and Mass Converter", description: "Convert between compound mass, amount, and particle count.", subject: "Chemistry", route: "/utilities/mole-mass", icon: FlaskConical, component: MoleMassUtility, recommendations: ["reaction", "molecule"] },
  { id: "molarity", name: "Molarity Calculator", description: "Calculate solution concentration from solute amount and volume.", subject: "Chemistry", route: "/utilities/molarity", icon: FlaskConical, component: MolarityUtility, recommendations: ["reaction"] },
  { id: "dilution", name: "Dilution Calculator", description: "Solve concentration and volume relationships with C₁V₁ = C₂V₂.", subject: "Chemistry", route: "/utilities/dilution", icon: Percent, component: DilutionUtility, recommendations: ["reaction"] },
  { id: "equation-balancer", name: "Equation Balancer", description: "Balance chemical equations while conserving atoms and charge.", subject: "Chemistry", route: "/utilities/equation-balancer", icon: FlaskConical, component: EquationBalancerUtility, recommendations: ["reaction"] },
  { id: "fraction-calculator", name: "Fraction Calculator", description: "Add, subtract, multiply, and divide simplified fractions and mixed numbers.", subject: "Mathematics", route: "/utilities/fraction-calculator", icon: Divide, component: FractionCalculatorUtility, recommendations: ["orvane", "practice"] },
  { id: "percentage-calculator", name: "Percentage Calculator", description: "Calculate a percentage of a value, percentage change, or the original value.", subject: "Mathematics", route: "/utilities/percentage-calculator", icon: Percent, component: PercentageCalculatorUtility, recommendations: ["orvane", "practice"] },
  { id: "scientific-notation", name: "Scientific Notation Converter", description: "Convert values to standard, scientific, and engineering notation.", subject: "Mathematics", route: "/utilities/scientific-notation", icon: Superscript, component: ScientificNotationUtility, recommendations: ["orvane", "reaction"] },
  { id: "significant-figures", name: "Significant Figures Calculator", description: "Count, round, and calculate with significant-figure precision rules.", subject: "Mathematics", route: "/utilities/significant-figures", icon: Sigma, component: SignificantFiguresUtility, recommendations: ["orvane", "reaction"] },
  { id: "quadratic-solver", name: "Quadratic Equation Solver", description: "Solve quadratic equations with real or complex roots.", subject: "Mathematics", route: "/utilities/quadratic-solver", icon: SquareFunction, component: QuadraticSolverUtility, recommendations: ["orvane", "practice"] },
  { id: "simultaneous-equations", name: "Simultaneous Equation Solver", description: "Solve small systems of linear equations and identify dependent or inconsistent systems.", subject: "Mathematics", route: "/utilities/simultaneous-equations", icon: Calculator, component: SimultaneousEquationUtility, recommendations: ["orvane", "practice"] },
  { id: "matrix-calculator", name: "Matrix Calculator", description: "Add, multiply, transpose, and find determinants or inverses of small matrices.", subject: "Mathematics", route: "/utilities/matrix-calculator", icon: Sigma, component: MatrixCalculatorUtility, recommendations: ["orvane"] },
  { id: "vector-calculator", name: "Vector Calculator", description: "Calculate vector magnitude, normalization, products, and angles in 3D.", subject: "Mathematics", route: "/utilities/vector-calculator", icon: Triangle, component: VectorCalculatorUtility, recommendations: ["orvane", "reaction"] },
  { id: "descriptive-statistics", name: "Descriptive Statistics Calculator", description: "Summarize numerical data with center, spread, modes, and quartiles.", subject: "Mathematics", route: "/utilities/descriptive-statistics", icon: Sigma, component: DescriptiveStatisticsUtility, recommendations: ["orvane", "practice"] },
  { id: "probability-distributions", name: "Probability Distribution Calculator", description: "Explore common discrete and continuous probability distributions.", subject: "Mathematics", route: "/utilities/probability-distributions", icon: Activity, component: ProbabilityDistributionUtility, recommendations: ["orvane", "practice"] },
];

export function getUtility(id: string): UtilityEntry | undefined {
  return UTILITY_REGISTRY.find(item => item.id === id);
}

export function getContextualUtilityIds(contextIds: readonly string[]): string[] {
  const contexts = new Set(contextIds);
  return UTILITY_REGISTRY.filter(item => item.recommendations.some(context => contexts.has(context))).map(item => item.id);
}

export const utilityStaticParams = UTILITY_REGISTRY.map(item => ({ utilityId: item.id }));
