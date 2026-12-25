export type OhmVariable = "voltage" | "current" | "resistance";
export function solveOhmsLaw(unknown: OhmVariable, values: Record<OhmVariable, number | null>) {
  const variables = Object.keys(values) as OhmVariable[];
  if (values[unknown] !== null || variables.filter(key => key !== unknown).some(key => values[key] === null)) throw new Error("Leave the selected unknown blank and enter the other two values.");
  if (variables.some(key => key !== unknown && (!Number.isFinite(values[key]) || values[key]! <= 0))) throw new Error("Known values must be finite and greater than zero.");
  const result = unknown === "voltage" ? values.current! * values.resistance!
    : unknown === "current" ? values.voltage! / values.resistance!
    : values.voltage! / values.current!;
  if (!Number.isFinite(result) || result <= 0) throw new Error("The result is outside the supported numeric range.");
  return result;
}

export type ResistorBandCount = 4 | 5 | 6;
export type ResistorColor = "black" | "brown" | "red" | "orange" | "yellow" | "green" | "blue" | "violet" | "gray" | "white" | "gold" | "silver";
const digits: Partial<Record<ResistorColor, number>> = { black: 0, brown: 1, red: 2, orange: 3, yellow: 4, green: 5, blue: 6, violet: 7, gray: 8, white: 9 };
const tolerance: Partial<Record<ResistorColor, number>> = { brown: 1, red: 2, green: .5, blue: .25, violet: .1, gray: .05, gold: 5, silver: 10 };
const temperatureCoefficient: Partial<Record<ResistorColor, number>> = { black: 250, brown: 100, red: 50, orange: 15, yellow: 25, blue: 10, violet: 5 };
function multiplier(color: ResistorColor) {
  if (color === "gold") return .1;
  if (color === "silver") return .01;
  const value = digits[color];
  if (value === undefined) throw new Error(`${color} is not a multiplier band color.`);
  return 10 ** value;
}
export function decodeResistorBands(colors: ResistorColor[]) {
  if (![4, 5, 6].includes(colors.length)) throw new Error("Choose four, five, or six resistor bands.");
  const significantCount = colors.length === 4 ? 2 : 3;
  const significant = colors.slice(0, significantCount).map(color => digits[color]);
  if (significant.some(value => value === undefined)) throw new Error("Significant-digit bands must use black through white.");
  const toleranceValue = tolerance[colors[significantCount + 1]!];
  if (toleranceValue === undefined) throw new Error("The tolerance band color is not supported.");
  const number = Number(significant.join("")) * multiplier(colors[significantCount]!);
  if (!Number.isFinite(number) || number <= 0) throw new Error("This band combination is outside the supported range.");
  const coefficient = colors.length === 6 ? temperatureCoefficient[colors[5]!] : undefined;
  if (colors.length === 6 && coefficient === undefined) throw new Error("The sixth band must be a supported temperature-coefficient color.");
  return { resistanceOhms: number, tolerancePercent: toleranceValue, temperatureCoefficientPpmPerC: coefficient };
}

export function parseResistanceList(input: string) {
  return input.trim().split(/[,;]|\r?\n/).flatMap(part => part.trim() ? part.trim().split(/\s+/).map(Number) : [NaN]);
}

const digitColors: ResistorColor[] = ["black", "brown", "red", "orange", "yellow", "green", "blue", "violet", "gray", "white"];
export function encodeResistorOhms(ohms: number, bandCount: ResistorBandCount = 4): ResistorColor[] {
  if (!Number.isFinite(ohms) || ohms <= 0) throw new Error("Enter a positive resistance in ohms.");
  const significantCount = bandCount === 4 ? 2 : 3;
  const scale = 10 ** (significantCount - 1);
  let multiplierPower = Math.floor(Math.log10(ohms) - (significantCount - 1));
  let digitsValue = Math.round(ohms / 10 ** multiplierPower);
  if (digitsValue >= 10 ** significantCount) {
    digitsValue = Math.round(digitsValue / 10);
    multiplierPower += 1;
  }
  if (digitsValue < scale) {
    digitsValue *= 10;
    multiplierPower -= 1;
  }
  if (multiplierPower < -2 || multiplierPower > 9) throw new Error("This resistance is outside the supported color-code range.");
  const digitText = String(digitsValue).padStart(significantCount, "0");
  const significant = [...digitText].map(digit => digitColors[Number(digit)]!);
  const multiplierColor: ResistorColor = multiplierPower === -1 ? "gold" : multiplierPower === -2 ? "silver" : digitColors[multiplierPower]!;
  const bands: ResistorColor[] = [...significant, multiplierColor, "gold"];
  if (bandCount === 6) bands.push("brown");
  return bands;
}

export function calculateResistance(values: number[], mode: "series" | "parallel") {
  if (!values.length || values.length > 100 || values.some(value => !Number.isFinite(value) || value <= 0)) throw new Error("Enter between 1 and 100 finite, positive resistances.");
  const result = mode === "series" ? values.reduce((sum, value) => sum + value, 0) : 1 / values.reduce((sum, value) => sum + 1 / value, 0);
  if (!Number.isFinite(result) || result <= 0) throw new Error("The equivalent resistance is outside the supported range.");
  return result;
}

export type DividerVariable = "inputVoltage" | "r1" | "r2" | "outputVoltage";
export function solveVoltageDivider(unknown: DividerVariable, values: Record<DividerVariable, number | null>) {
  const keys = Object.keys(values) as DividerVariable[];
  if (values[unknown] !== null || keys.filter(key => key !== unknown).some(key => values[key] === null)) throw new Error("Leave the selected unknown blank and enter the other three values.");
  const known = values as Record<DividerVariable, number | null>;
  for (const key of keys.filter(key => key !== unknown)) if (!Number.isFinite(known[key]) || known[key]! <= 0) throw new Error("Known voltages and resistances must be finite and greater than zero.");
  if (unknown === "outputVoltage") {
    const scale = Math.max(known.r1!, known.r2!);
    const value = known.inputVoltage! * ((known.r2! / scale) / (known.r1! / scale + known.r2! / scale));
    if (!Number.isFinite(value) || value <= 0 || value >= known.inputVoltage!) throw new Error("The divider output must be between zero and the input voltage.");
    return value;
  }
  if (unknown === "inputVoltage") {
    const result = known.outputVoltage! + known.outputVoltage! * (known.r1! / known.r2!);
    if (!Number.isFinite(result) || result <= known.outputVoltage!) throw new Error("The result is outside the supported numeric range.");
    return result;
  }
  if (known.outputVoltage! >= known.inputVoltage!) throw new Error("Output voltage must be less than input voltage for a passive divider.");
  const value = unknown === "r1" ? known.r2! * (known.inputVoltage! / known.outputVoltage! - 1)
    : known.r1! * known.outputVoltage! / (known.inputVoltage! - known.outputVoltage!);
  if (!Number.isFinite(value) || value <= 0) throw new Error("The result is outside the supported numeric range.");
  return value;
}

export type PowerVariable = "power" | "voltage" | "current" | "resistance";
export function solveElectricalPower(unknown: PowerVariable, values: Record<PowerVariable, number | null>) {
  if (values[unknown] !== null) throw new Error("Leave the selected unknown blank.");
  const known = (Object.keys(values) as PowerVariable[]).filter(key => key !== unknown && values[key] !== null);
  if (known.length < 2) throw new Error("Enter at least two known electrical values.");
  if (known.some(key => !Number.isFinite(values[key]) || values[key]! <= 0)) throw new Error("Known values must be finite and greater than zero.");
  const a = known[0]!, b = known[1]!;
  let voltage: number, current: number, resistance: number, power: number;
  const x = values[a]!, y = values[b]!;
  if (a === "voltage" && b === "current" || a === "current" && b === "voltage") { voltage = values.voltage!; current = values.current!; resistance = voltage / current; power = voltage * current; }
  else if (a === "voltage" && b === "resistance" || a === "resistance" && b === "voltage") { voltage = values.voltage!; resistance = values.resistance!; current = voltage / resistance; power = voltage * current; }
  else if (a === "voltage" && b === "power" || a === "power" && b === "voltage") { voltage = values.voltage!; power = values.power!; current = power / voltage; resistance = voltage / current; }
  else if (a === "current" && b === "resistance" || a === "resistance" && b === "current") { current = values.current!; resistance = values.resistance!; voltage = current * resistance; power = voltage * current; }
  else if (a === "current" && b === "power" || a === "power" && b === "current") { current = values.current!; power = values.power!; voltage = power / current; resistance = voltage / current; }
  else { resistance = values.resistance!; power = values.power!; current = Math.sqrt(power / resistance); voltage = current * resistance; }
  const derived: Record<PowerVariable, number> = { power, voltage, current, resistance };
  for (const key of known.slice(2)) if ((!Number.isFinite(derived[key]) || Math.abs(values[key]! - derived[key]) > 1e-8 * Math.max(Math.abs(values[key]!), Math.abs(derived[key])))) throw new Error("The supplied values are inconsistent with P = VI and Ohm’s law.");
  const result = derived[unknown];
  if (!Number.isFinite(result) || result <= 0) throw new Error(`The result is outside the supported numeric range (${a}=${x}, ${b}=${y}).`);
  return result;
}

export type SiPrefix = "u" | "m" | "" | "k" | "M";
const SI_SCALE: Record<SiPrefix, number> = { u: 1e-6, m: 1e-3, "": 1, k: 1e3, M: 1e6 };
export function siPrefixDisplay(prefix: SiPrefix) {
  return prefix === "u" ? "µ" : prefix;
}

export function solveElectricalPowerWithPrefixes(
  unknown: PowerVariable,
  values: Record<PowerVariable, number | null>,
  prefixes: Record<PowerVariable, SiPrefix>,
) {
  const baseValues = Object.fromEntries(
    (Object.keys(values) as PowerVariable[]).map(key => [
      key,
      values[key] === null ? null : values[key]! * SI_SCALE[prefixes[key]],
    ]),
  ) as Record<PowerVariable, number | null>;
  const solvedBase = solveElectricalPower(unknown, baseValues);
  return {
    value: solvedBase / SI_SCALE[prefixes[unknown]],
    baseValue: solvedBase,
  };
}
