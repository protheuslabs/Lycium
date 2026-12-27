import { parseFormula } from "../../chemistry-core";
import { balanceReaction, parseReactionText, speciesComposition } from "../Reaction/reactionModel";

export function molarMass(formula: string) { return parseFormula(formula).molarMass; }
export function moleMass(formula: string, value: number, mode: "mass" | "moles" | "particles") {
  if (!Number.isFinite(value) || value < 0) throw new Error("Enter a finite, non-negative value.");
  const mass = molarMass(formula);
  const moles = mode === "mass" ? value / mass : mode === "particles" ? value / 6.02214076e23 : value;
  const result = { mass: moles * mass, moles, particles: moles * 6.02214076e23, molarMass: mass };
  if (Object.values(result).some(value => !Number.isFinite(value))) throw new Error("The result is outside the supported numeric range.");
  return result;
}
export function calculateMolarity(moles: number, liters: number) {
  if (!Number.isFinite(moles) || moles < 0 || !Number.isFinite(liters) || liters <= 0) throw new Error("Moles must be non-negative and volume must be greater than zero.");
  const result = moles / liters;
  if (!Number.isFinite(result)) throw new Error("The result is outside the supported numeric range.");
  return result;
}
export function calculateMassMolarity(formula: string, massGrams: number, liters: number) {
  if (!Number.isFinite(massGrams) || massGrams < 0) throw new Error("Solute mass must be a finite, non-negative amount.");
  const mass = molarMass(formula), moles = massGrams / mass, molarity = calculateMolarity(moles, liters);
  return { mass, moles, molarity };
}
export function solveDilution(values: [number | null, number | null, number | null, number | null]) {
  if (values.filter(value => value !== null).length !== 3 || values.some(value => value !== null && (!Number.isFinite(value) || value < 0))) throw new Error("Enter exactly three non-negative values; leave one unknown.");
  const [c1, v1, c2, v2] = values;
  const result = c1 === null && v1! > 0 ? c2! * v2! / v1!
    : v1 === null && c1! > 0 ? c2! * v2! / c1!
    : c2 === null && v2! > 0 ? c1! * v1! / v2!
    : v2 === null && c2! > 0 ? c1! * v1! / c2!
    : NaN;
  if (!Number.isFinite(result)) throw new Error("The unknown cannot be solved within the supported numeric range.");
  if ((v2 ?? result) <= 0) throw new Error("Final solution volume must be greater than zero.");
  return result;
}
export function balanceEquation(equation: string) {
  try {
    const result = balanceReaction(parseReactionText(equation));
    return result.status === "balanced" ? result.coefficients : { error: result.message };
  } catch (error) { return { error: error instanceof Error ? error.message : "Invalid chemical equation." }; }
}

export function reactionAtomCountComparison(equation: string, coefficients: number[]) {
  const document = parseReactionText(equation), species = [...document.reactants, ...document.products];
  if (species.length !== coefficients.length || coefficients.some(value => !Number.isSafeInteger(value) || value <= 0)) throw new Error("Balanced coefficients do not match the reaction species.");
  const compositions = species.map(speciesComposition), elements = [...new Set(compositions.flatMap(item => [...item.counts.keys()]))].sort();
  return elements.map(element => {
    const sideCount = (start:number,end:number, weighted:boolean) => species.slice(start,end).reduce((sum,item,index) => sum+(compositions[start+index]!.counts.get(element)??0)*(weighted?coefficients[start+index]!:item.coefficient),0);
    const split=document.reactants.length;
    return {element, enteredReactants:sideCount(0,split,false),enteredProducts:sideCount(split,species.length,false),balancedReactants:sideCount(0,split,true),balancedProducts:sideCount(split,species.length,true)};
  });
}

/** Accept formatted formula subscripts without changing shared parser semantics. */
export function parseMolarMassFormula(formula: string) {
  const parsed = parseFormula(formula.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, digit => String("₀₁₂₃₄₅₆₇₈₉".indexOf(digit))));
  if (!parsed.counts.size || !Number.isFinite(parsed.molarMass) || parsed.molarMass <= 0 || [...parsed.counts.values()].some(count => !Number.isSafeInteger(count))) throw new Error("The formula is outside the supported numeric range.");
  return parsed;
}

/** Keep charge and phase visible; clipboard uses an editable parser-compatible representation. */
export function formatBalancedEquation(equation: string, coefficients: number[], pretty: boolean) {
  const document = parseReactionText(equation);
  const phases = {solid: "(s)", liquid: "(l)", gas: "(g)", aqueous: "(aq)", unspecified: ""} as const;
  const side = (entries: typeof document.reactants, offset: number) => entries.map((item, i) => {
    const formula = pretty ? item.formula.replace(/\d/g, digit => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)]!) : item.formula;
    const charge = item.charge ? `^${Math.abs(item.charge) === 1 ? "" : Math.abs(item.charge)}${item.charge > 0 ? "+" : "-"}` : "";
    return `${coefficients[offset + i] === 1 ? "" : coefficients[offset + i]}${formula}${charge}${phases[item.phase]}`;
  }).join(" + ");
  return `${side(document.reactants, 0)} ${pretty ? "→" : "->"} ${side(document.products, document.reactants.length)}`;
}
