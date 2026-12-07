import { parseFormula } from "../../chemistry-core";
import { balanceReaction, parseReactionText } from "../Reaction/reactionModel";

export function molarMass(formula: string) { return parseFormula(formula).molarMass; }
export function moleMass(formula: string, value: number, mode: "mass" | "moles" | "particles") {
  if (!Number.isFinite(value) || value < 0) throw new Error("Enter a finite, non-negative value.");
  const mass = molarMass(formula);
  const moles = mode === "mass" ? value / mass : mode === "particles" ? value / 6.02214076e23 : value;
  return { mass: moles * mass, moles, particles: moles * 6.02214076e23, molarMass: mass };
}
export function calculateMolarity(moles: number, liters: number) {
  if (!Number.isFinite(moles) || moles < 0 || !Number.isFinite(liters) || liters <= 0) throw new Error("Moles must be non-negative and volume must be greater than zero.");
  return moles / liters;
}
export function solveDilution(values: [number | null, number | null, number | null, number | null]) {
  if (values.filter(value => value !== null).length !== 3 || values.some(value => value !== null && (!Number.isFinite(value) || value < 0))) throw new Error("Enter exactly three non-negative values; leave one unknown.");
  const [c1, v1, c2, v2] = values;
  if (c1 === null && v1! > 0) return c2! * v2! / v1!;
  if (v1 === null && c1! > 0) return c2! * v2! / c1!;
  if (c2 === null && v2! > 0) return c1! * v1! / v2!;
  if (v2 === null && c2! > 0) return c1! * v1! / c2!;
  throw new Error("The unknown cannot be solved from these values.");
}
export function balanceEquation(equation: string) {
  try {
    const result = balanceReaction(parseReactionText(equation));
    return result.status === "balanced" ? result.coefficients : { error: result.message };
  } catch (error) { return { error: error instanceof Error ? error.message : "Invalid chemical equation." }; }
}
