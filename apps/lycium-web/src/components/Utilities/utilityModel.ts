import { ComputeEngine } from "@cortex-js/compute-engine";

export type AngleMode = "deg" | "rad";

function normalizeCalculatorInput(input: string): string {
  let value = input
    .replace(/[×·]/g, "\\times ")
    .replace(/÷/g, "\\div ")
    .replace(/π|\bpi\b/gi, "\\pi")
    .replace(/\b(?:e|Euler)\b/g, "\\exponentialE");

  value = value.replace(/\\?(sin|cos|tan|arcsin|arccos|arctan|log|ln)\s*\(/gi, (_match, name: string) => `\\${name}(`);

  // The Compute Engine's LaTeX parser uses braces for square-root arguments.
  // Match balanced parentheses so nested expressions such as sqrt(sin(30))
  // don't close the root at the first inner parenthesis.
  const rootPattern = /\\?sqrt\s*\(/gi;
  let result = "";
  let cursor = 0;
  for (const match of value.matchAll(rootPattern)) {
    const start = match.index ?? 0;
    if (start < cursor) continue;
    const openParen = start + match[0].lastIndexOf("(");
    let depth = 1;
    let end = openParen + 1;
    for (; end < value.length && depth > 0; end++) {
      if (value[end] === "(") depth++;
      else if (value[end] === ")") depth--;
    }
    if (depth !== 0) continue;
    result += value.slice(cursor, start);
    result += `\\sqrt{${normalizeCalculatorInput(value.slice(openParen + 1, end - 1))}}`;
    cursor = end;
    rootPattern.lastIndex = end;
  }
  return result + value.slice(cursor);
}

export function evaluateScientificExpression(expression: string, angleMode: AngleMode = "rad"): number {
  const source = expression.trim();
  if (!source || source.length > 240) throw new Error("Enter a shorter expression.");
  const engine = new ComputeEngine();
  engine.angularUnit = angleMode;
  const parsed = engine.parse(normalizeCalculatorInput(source));
  if (parsed.errors.length > 0) throw new Error("Check the expression syntax.");
  const result = parsed.N().valueOf();
  if (typeof result !== "number" || !Number.isFinite(result)) throw new Error("This expression does not have a real numeric result.");
  return result;
}

export type UnitCategory = "length" | "mass" | "volume" | "temperature" | "time" | "area" | "speed" | "pressure" | "energy";
export type UnitDefinition = { id: string; label: string; factor?: number; offset?: number };
export type UnitCategoryDefinition = { id: UnitCategory; label: string; units: UnitDefinition[] };

export const UNIT_CATEGORIES: UnitCategoryDefinition[] = [
  { id: "length", label: "Length", units: [{id:"m",label:"Meters",factor:1},{id:"km",label:"Kilometers",factor:1000},{id:"cm",label:"Centimeters",factor:.01},{id:"mm",label:"Millimeters",factor:.001},{id:"mi",label:"Miles",factor:1609.344},{id:"yd",label:"Yards",factor:.9144},{id:"ft",label:"Feet",factor:.3048},{id:"in",label:"Inches",factor:.0254}] },
  { id: "mass", label: "Mass", units: [{id:"kg",label:"Kilograms",factor:1},{id:"g",label:"Grams",factor:.001},{id:"mg",label:"Milligrams",factor:.000001},{id:"lb",label:"Pounds",factor:.45359237},{id:"oz",label:"Ounces",factor:.028349523125}] },
  { id: "volume", label: "Volume", units: [{id:"L",label:"Liters",factor:1},{id:"mL",label:"Milliliters",factor:.001},{id:"m³",label:"Cubic meters",factor:1000},{id:"cup",label:"US cups",factor:.2365882365},{id:"gal",label:"US gallons",factor:3.785411784}] },
  { id: "temperature", label: "Temperature", units: [{id:"°C",label:"Celsius"},{id:"°F",label:"Fahrenheit"},{id:"K",label:"Kelvin"}] },
  { id: "time", label: "Time", units: [{id:"s",label:"Seconds",factor:1},{id:"ms",label:"Milliseconds",factor:.001},{id:"min",label:"Minutes",factor:60},{id:"h",label:"Hours",factor:3600},{id:"day",label:"Days",factor:86400}] },
  { id: "area", label: "Area", units: [{id:"m²",label:"Square meters",factor:1},{id:"km²",label:"Square kilometers",factor:1_000_000},{id:"cm²",label:"Square centimeters",factor:.0001},{id:"ft²",label:"Square feet",factor:.09290304},{id:"acre",label:"Acres",factor:4046.8564224}] },
  { id: "speed", label: "Speed", units: [{id:"m/s",label:"Meters per second",factor:1},{id:"km/h",label:"Kilometers per hour",factor:1/3.6},{id:"mph",label:"Miles per hour",factor:.44704},{id:"ft/s",label:"Feet per second",factor:.3048}] },
  { id: "pressure", label: "Pressure", units: [{id:"Pa",label:"Pascals",factor:1},{id:"kPa",label:"Kilopascals",factor:1000},{id:"bar",label:"Bar",factor:100000},{id:"atm",label:"Atmospheres",factor:101325},{id:"psi",label:"Pounds per square inch",factor:6894.757293168},{id:"mmHg",label:"Millimeters of mercury",factor:133.322387415}] },
  { id: "energy", label: "Energy", units: [{id:"J",label:"Joules",factor:1},{id:"kJ",label:"Kilojoules",factor:1000},{id:"cal",label:"Calories",factor:4.184},{id:"kcal",label:"Kilocalories",factor:4184},{id:"Wh",label:"Watt-hours",factor:3600},{id:"kWh",label:"Kilowatt-hours",factor:3_600_000},{id:"eV",label:"Electronvolts",factor:1.602176634e-19}] },
];

export type RecentUnitPair = { category: UnitCategory; from: string; to: string };

export function normalizeRecentUnitPairs(value: unknown): RecentUnitPair[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry: unknown): entry is RecentUnitPair => {
    if (!entry || typeof entry !== "object") return false;
    const { category, from, to } = entry as Record<string, unknown>;
    if (typeof from !== "string" || typeof to !== "string" || from === to) return false;
    const units = UNIT_CATEGORIES.find(group => group.id === category)?.units;
    return Boolean(units?.some(unit => unit.id === from) && units.some(unit => unit.id === to));
  }).slice(0, 6);
}

export function convertUnits(value: number, category: UnitCategory, fromId: string, toId: string): number {
  if (!Number.isFinite(value)) throw new Error("Enter a valid number.");
  const definition = UNIT_CATEGORIES.find(item => item.id === category);
  const from = definition?.units.find(unit => unit.id === fromId);
  const to = definition?.units.find(unit => unit.id === toId);
  if (!from || !to) throw new Error("Choose units from the same measurement category.");
  if (category === "temperature") {
    const celsius = fromId === "°C" ? value : fromId === "°F" ? (value - 32) * 5 / 9 : value - 273.15;
    return toId === "°C" ? celsius : toId === "°F" ? celsius * 9 / 5 + 32 : celsius + 273.15;
  }
  return value * (from.factor ?? 1) / (to.factor ?? 1);
}

export function formatUtilityNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumSignificantDigits: 10 }).format(value);
}
