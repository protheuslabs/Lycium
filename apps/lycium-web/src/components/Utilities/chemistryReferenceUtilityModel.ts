import { getElement } from "../../chemistry-core";

export function calculateEmpiricalFormula(symbolInput: string, values: number[], basis: "percent" | "mass") {
  const symbols = symbolInput.split(",").map(value => value.trim());
  if (symbols.length < 2 || symbols.length !== values.length || symbols.some(symbol => !symbol)) throw new Error("Enter at least two element symbols and one matching value for each.");
  if (new Set(symbols.map(symbol => symbol.toLowerCase())).size !== symbols.length) throw new Error("Enter each element symbol only once.");
  if (values.some(value => !Number.isFinite(value) || value <= 0)) throw new Error("All composition values must be finite and greater than zero.");
  if (basis === "percent" && Math.abs(values.reduce((sum, value) => sum + value, 0) - 100) > 1) throw new Error("Mass percentages should sum to approximately 100% (within 1%).");
  const elementMoles = symbols.map((symbol, index) => {
    const element = getElement(symbol);
    if (!element) throw new Error(`Unknown element symbol “${symbol}”.`);
    return values[index]! / element.atomicWeight.value;
  });
  const ratios = elementMoles.map(value => value / Math.min(...elementMoles));
  let counts: number[] | null = null;
  for (let multiplier = 1; multiplier <= 12; multiplier += 1) {
    const candidate = ratios.map(value => Math.round(value * multiplier));
    if (candidate.some(value => value < 1 || value > 999)) continue;
    if (ratios.every((value, index) => Math.abs(value * multiplier - candidate[index]!) <= 0.015 * Math.max(1, candidate[index]!))) {
      const divisor = candidate.reduce((a, b) => gcd(a, b));
      counts = candidate.map(value => value / divisor);
      break;
    }
  }
  if (!counts) throw new Error("The mole ratio does not fit a small whole-number formula confidently. Check values or report additional composition precision.");
  return symbols.map((symbol, index) => `${symbol}${counts![index] === 1 ? "" : counts![index]}`).join("");
}

export type GasVariable = "pressure" | "volume" | "moles" | "temperature";
export function solveGasLaw(unknown: GasVariable, values: Record<GasVariable, number | null>) {
  const keys = Object.keys(values) as GasVariable[];
  if (keys.filter(key => key !== unknown).some(key => values[key] === null) || values[unknown] !== null) throw new Error("Enter exactly the three known gas values; leave the selected unknown blank.");
  const known = Object.fromEntries(keys.map(key => [key, key === unknown ? null : values[key]])) as Record<GasVariable, number | null>;
  if (keys.some(key => key !== unknown && (!Number.isFinite(known[key]) || known[key]! <= 0))) throw new Error("Pressure, volume, amount, and absolute temperature must be greater than zero.");
  const R = 8.31446261815324;
  const result = unknown === "pressure" ? known.moles! * R * known.temperature! / known.volume!
    : unknown === "volume" ? known.moles! * R * known.temperature! / known.pressure!
    : unknown === "moles" ? known.pressure! * known.volume! / (R * known.temperature!)
    : known.pressure! * known.volume! / (known.moles! * R);
  if (!Number.isFinite(result) || result <= 0) throw new Error("The result is outside the supported numeric range.");
  return result;
}

export type PHVariable = "ph" | "poh" | "hydrogen" | "hydroxide";
export function solvePH(unknown: PHVariable, values: Record<PHVariable, number | null>) {
  const pHValues: number[] = [];
  if (values.ph !== null) { if (!Number.isFinite(values.ph)) throw new Error("pH must be finite."); pHValues.push(values.ph); }
  if (values.poh !== null) { if (!Number.isFinite(values.poh)) throw new Error("pOH must be finite."); pHValues.push(14 - values.poh); }
  if (values.hydrogen !== null) { if (!Number.isFinite(values.hydrogen) || values.hydrogen <= 0) throw new Error("Hydrogen concentration must be greater than zero."); pHValues.push(-Math.log10(values.hydrogen)); }
  if (values.hydroxide !== null) { if (!Number.isFinite(values.hydroxide) || values.hydroxide <= 0) throw new Error("Hydroxide concentration must be greater than zero."); pHValues.push(14 + Math.log10(values.hydroxide)); }
  if (pHValues.length !== 1) throw new Error("Enter exactly one known pH, pOH, or ion concentration.");
  const pH = pHValues[0]!;
  const result = unknown === "ph" ? pH : unknown === "poh" ? 14 - pH : unknown === "hydrogen" ? 10 ** -pH : 10 ** (pH - 14);
  if (!Number.isFinite(result) || result <= 0 && unknown !== "ph" && unknown !== "poh") throw new Error("The result is outside the supported numeric range.");
  return result;
}

export type HalfLifeVariable = "initial" | "remaining" | "time" | "halfLife";
export function solveHalfLife(unknown: HalfLifeVariable, values: Record<HalfLifeVariable, number | null>) {
  const keys = Object.keys(values) as HalfLifeVariable[];
  if (keys.filter(key => key !== unknown).some(key => values[key] === null) || values[unknown] !== null) throw new Error("Enter exactly three known values and leave the selected unknown blank.");
  const known = Object.fromEntries(keys.map(key => [key, key === unknown ? null : values[key]])) as Record<HalfLifeVariable, number | null>;
  if (unknown !== "initial" && known.initial! <= 0 || unknown !== "remaining" && known.remaining! <= 0 || unknown !== "time" && known.time! < 0 || unknown !== "halfLife" && known.halfLife! <= 0) throw new Error("Quantities and half-life must be positive; elapsed time cannot be negative.");
  if (unknown !== "initial" && unknown !== "remaining" && known.remaining! > known.initial!) throw new Error("Remaining quantity cannot exceed the initial quantity in a decay model.");
  const fraction = unknown === "halfLife" ? known.remaining! / known.initial! : 0;
  const result = unknown === "remaining" ? known.initial! * 0.5 ** (known.time! / known.halfLife!)
    : unknown === "initial" ? known.remaining! / (0.5 ** (known.time! / known.halfLife!))
    : unknown === "time" ? known.halfLife! * Math.log(known.remaining! / known.initial!) / Math.log(0.5)
    : known.time! * Math.log(0.5) / Math.log(fraction);
  if (!Number.isFinite(result) || result < 0 || result === 0 && unknown !== "time") throw new Error("The result is outside the supported numeric range; a half-life cannot be determined when no decay has occurred.");
  return result;
}

function gcd(a: number, b: number): number { return b === 0 ? a : gcd(b, a % b); }
