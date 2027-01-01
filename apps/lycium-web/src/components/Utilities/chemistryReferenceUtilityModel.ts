import { getElement } from "../../chemistry-core";

export interface EmpiricalFormulaStepRow {
  symbol: string;
  atomicWeight: number;
  inputValue: number;
  moles: number;
  moleRatio: number;
  scaledRatio: number;
  wholeCount: number;
}

export interface EmpiricalFormulaBreakdown {
  formula: string;
  basis: "percent" | "mass";
  multiplier: number;
  rows: EmpiricalFormulaStepRow[];
}

export function calculateEmpiricalFormulaSteps(symbolInput: string, values: number[], basis: "percent" | "mass"): EmpiricalFormulaBreakdown {
  const symbols = symbolInput.split(",").map(value => value.trim());
  if (symbols.length < 2 || symbols.length !== values.length || symbols.some(symbol => !symbol)) throw new Error("Enter at least two element symbols and one matching value for each.");
  if (new Set(symbols.map(symbol => symbol.toLowerCase())).size !== symbols.length) throw new Error("Enter each element symbol only once.");
  if (values.some(value => !Number.isFinite(value) || value <= 0)) throw new Error("All composition values must be finite and greater than zero.");
  if (basis === "percent" && Math.abs(values.reduce((sum, value) => sum + value, 0) - 100) > 1) throw new Error("Mass percentages should sum to approximately 100% (within 1%).");
  const elements = symbols.map((symbol, index) => {
    const element = getElement(symbol);
    if (!element) throw new Error(`Unknown element symbol “${symbol}”.`);
    return { symbol: element.symbol, atomicWeight: element.atomicWeight.value, inputValue: values[index]!, moles: values[index]! / element.atomicWeight.value };
  });
  if (new Set(elements.map(item => item.symbol)).size !== elements.length) throw new Error("Enter each element symbol only once.");
  const minMoles = Math.min(...elements.map(item => item.moles));
  const ratios = elements.map(item => item.moles / minMoles);
  let counts: number[] | null = null;
  let chosenMultiplier = 1;
  for (let multiplier = 1; multiplier <= 12; multiplier += 1) {
    const candidate = ratios.map(value => Math.round(value * multiplier));
    if (candidate.some(value => value < 1 || value > 999)) continue;
    if (ratios.every((value, index) => Math.abs(value * multiplier - candidate[index]!) <= 0.015 * Math.max(1, candidate[index]!))) {
      const divisor = candidate.reduce((a, b) => gcd(a, b));
      counts = candidate.map(value => value / divisor);
      chosenMultiplier = multiplier / divisor;
      break;
    }
  }
  if (!counts) throw new Error("The mole ratio does not fit a small whole-number formula confidently. Check values or report additional composition precision.");
  const formula = elements.map((item, index) => `${item.symbol}${counts![index] === 1 ? "" : counts![index]}`).join("");
  const rows = elements.map((item, index) => ({
    ...item,
    moleRatio: ratios[index]!,
    scaledRatio: ratios[index]! * chosenMultiplier,
    wholeCount: counts![index]!,
  }));
  return { formula, basis, multiplier: chosenMultiplier, rows };
}

export function calculateEmpiricalFormula(symbolInput: string, values: number[], basis: "percent" | "mass") {
  return calculateEmpiricalFormulaSteps(symbolInput, values, basis).formula;
}

export type PressureUnit = "kPa" | "atm" | "bar" | "Pa" | "mmHg" | "psi";
export type VolumeUnit = "L" | "mL" | "m3";
export type TemperatureUnit = "K" | "C" | "F";
export interface GasUnits {
  pressure: PressureUnit;
  volume: VolumeUnit;
  temperature: TemperatureUnit;
}

const PRESSURE_TO_KPA: Record<PressureUnit, number> = {
  kPa: 1,
  atm: 101.325,
  bar: 100,
  Pa: 0.001,
  mmHg: 101.325 / 760,
  psi: 6.894757293168361,
};

const VOLUME_TO_LITERS: Record<VolumeUnit, number> = {
  L: 1,
  mL: 0.001,
  m3: 1000,
};

export function convertPressure(value: number, from: PressureUnit, to: PressureUnit) {
  return value * PRESSURE_TO_KPA[from] / PRESSURE_TO_KPA[to];
}

export function convertVolume(value: number, from: VolumeUnit, to: VolumeUnit) {
  return value * VOLUME_TO_LITERS[from] / VOLUME_TO_LITERS[to];
}

export function convertTemperature(value: number, from: TemperatureUnit, to: TemperatureUnit) {
  const kelvin = from === "K" ? value : from === "C" ? value + 273.15 : (value - 32) * (5 / 9) + 273.15;
  return to === "K" ? kelvin : to === "C" ? kelvin - 273.15 : (kelvin - 273.15) * (9 / 5) + 32;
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

export function solveGasLawWithUnits(unknown: GasVariable, values: Record<GasVariable, number | null>, units: GasUnits) {
  const keys = Object.keys(values) as GasVariable[];
  if (keys.filter(key => key !== unknown).some(key => values[key] === null || !Number.isFinite(values[key])) || values[unknown] !== null) {
    throw new Error("Enter exactly the three known gas values; leave the selected unknown blank.");
  }
  const consistent: Record<GasVariable, number | null> = {
    pressure: values.pressure === null ? null : convertPressure(values.pressure, units.pressure, "kPa"),
    volume: values.volume === null ? null : convertVolume(values.volume, units.volume, "L"),
    moles: values.moles,
    temperature: values.temperature === null ? null : convertTemperature(values.temperature, units.temperature, "K"),
  };
  const solvedConsistent = solveGasLaw(unknown, consistent);
  const solved = unknown === "pressure"
    ? convertPressure(solvedConsistent, "kPa", units.pressure)
    : unknown === "volume"
      ? convertVolume(solvedConsistent, "L", units.volume)
      : unknown === "temperature"
        ? convertTemperature(solvedConsistent, "K", units.temperature)
        : solvedConsistent;
  if (!Number.isFinite(solved) || (unknown !== "temperature" && solved <= 0)) throw new Error("The result is outside the supported numeric range.");
  return { value: solved, consistentValue: solvedConsistent, consistent };
}

export type PHVariable = "ph" | "poh" | "hydrogen" | "hydroxide";
export function solvePH(unknown: PHVariable, values: Record<PHVariable, number | null>) {
  return solvePHProfile(unknown, values).result;
}

export interface PHProfile {
  result: number;
  ph: number;
  poh: number;
  hydrogen: number;
  hydroxide: number;
  classification: "Acidic" | "Neutral" | "Basic";
}

export function solvePHProfile(unknown: PHVariable, values: Record<PHVariable, number | null>): PHProfile {
  const pHValues: number[] = [];
  if (values.ph !== null) { if (!Number.isFinite(values.ph)) throw new Error("pH must be finite."); pHValues.push(values.ph); }
  if (values.poh !== null) { if (!Number.isFinite(values.poh)) throw new Error("pOH must be finite."); pHValues.push(14 - values.poh); }
  if (values.hydrogen !== null) { if (!Number.isFinite(values.hydrogen) || values.hydrogen <= 0) throw new Error("Hydrogen concentration must be greater than zero."); pHValues.push(-Math.log10(values.hydrogen)); }
  if (values.hydroxide !== null) { if (!Number.isFinite(values.hydroxide) || values.hydroxide <= 0) throw new Error("Hydroxide concentration must be greater than zero."); pHValues.push(14 + Math.log10(values.hydroxide)); }
  if (pHValues.length !== 1) throw new Error("Enter exactly one known pH, pOH, or ion concentration.");
  if (values[unknown] !== null) throw new Error("Leave the selected unknown blank and enter one known value.");
  const ph = pHValues[0]!;
  const poh = 14 - ph;
  const hydrogen = 10 ** -ph;
  const hydroxide = 10 ** (ph - 14);
  const result = unknown === "ph" ? ph : unknown === "poh" ? poh : unknown === "hydrogen" ? hydrogen : hydroxide;
  if (!Number.isFinite(result) || result <= 0 && unknown !== "ph" && unknown !== "poh") throw new Error("The result is outside the supported numeric range.");
  const classification = Math.abs(ph - 7) < 1e-6 ? "Neutral" : ph < 7 ? "Acidic" : "Basic";
  return { result, ph, poh, hydrogen, hydroxide, classification };
}

export type HalfLifeVariable = "initial" | "remaining" | "time" | "halfLife";
export function solveHalfLife(unknown: HalfLifeVariable, values: Record<HalfLifeVariable, number | null>) {
  const keys = Object.keys(values) as HalfLifeVariable[];
  if (keys.filter(key => key !== unknown).some(key => values[key] === null) || values[unknown] !== null) throw new Error("Enter exactly three known values and leave the selected unknown blank.");
  const known = Object.fromEntries(keys.map(key => [key, key === unknown ? null : values[key]])) as Record<HalfLifeVariable, number | null>;
  if (keys.some(key => key !== unknown && !Number.isFinite(known[key]))) throw new Error("Known values must be finite numbers.");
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

/** A successful inverse or forward solve always has a complete decay profile. */
export function buildHalfLifePlot(unknown: HalfLifeVariable, values: Record<HalfLifeVariable, number | null>) {
  const answer = solveHalfLife(unknown, values);
  const complete = { ...values, [unknown]: answer } as Record<HalfLifeVariable, number>;
  const elapsedHalfLives = complete.time / complete.halfLife;
  const endHalfLives = Math.max(3, elapsedHalfLives * 1.25);
  const samples = Array.from({length:49}, (_,i) => complete.initial * Math.pow(.5, endHalfLives * i / 48));
  return { endHalfLives, samples, point: { xFraction: elapsedHalfLives / endHalfLives, yFraction: complete.remaining / complete.initial, label: `At ${Number(complete.time.toPrecision(7))}: ${Number(complete.remaining.toPrecision(7))}` } };
}

export const PHYSICAL_CONSTANTS = [
  { name: "Speed of light in vacuum", symbol: "c", value: "299,792,458", unit: "m·s⁻¹", status: "exact", category: "universal", plain: "c = 299792458 m/s" },
  { name: "Planck constant", symbol: "h", value: "6.62607015 × 10⁻³⁴", unit: "J·s", status: "exact", category: "universal", plain: "h = 6.62607015e-34 J s" },
  { name: "Elementary charge", symbol: "e", value: "1.602176634 × 10⁻¹⁹", unit: "C", status: "exact", category: "electromagnetic", plain: "e = 1.602176634e-19 C" },
  { name: "Avogadro constant", symbol: "Nₐ", value: "6.02214076 × 10²³", unit: "mol⁻¹", status: "exact", category: "statistical", plain: "Na = 6.02214076e23 /mol" },
  { name: "Boltzmann constant", symbol: "kB", value: "1.380649 × 10⁻²³", unit: "J·K⁻¹", status: "exact", category: "statistical", plain: "kB = 1.380649e-23 J/K" },
  { name: "Molar gas constant", symbol: "R", value: "8.31446261815324", unit: "J·mol⁻¹·K⁻¹", status: "from exact SI constants", category: "statistical", plain: "R = 8.31446261815324 J/(mol K)" },
  { name: "Standard gravity", symbol: "g₀", value: "9.80665", unit: "m·s⁻²", status: "conventional value", category: "mechanical", plain: "g0 = 9.80665 m/s^2" },
];
/** Recognize the ASCII notation the utility itself copies, and prefer exact symbol matches. */
export function searchPhysicalConstants(query: string, category: string) {
  const normalize = (value: string) => value.normalize("NFKC").replaceAll("−", "-").trim().toLowerCase();
  const term = normalize(query);
  const scope = PHYSICAL_CONSTANTS.filter(row => category === "all" || row.category === category);
  const exact = scope.filter(row => normalize(row.symbol) === term);
  return exact.length ? exact : scope.filter(row => normalize(`${row.name} ${row.symbol} ${row.value} ${row.unit} ${row.status} ${row.plain}`).includes(term));
}

function gcd(a: number, b: number): number { return b === 0 ? a : gcd(b, a % b); }
