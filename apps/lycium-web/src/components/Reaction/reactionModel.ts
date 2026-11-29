import { parseFormula } from "../../chemistry-core";

export type ChemicalPhase = "solid" | "liquid" | "gas" | "aqueous" | "unspecified";
export type ReactionSide = "reactant" | "product";
export type ReactionView = "equation" | "particles" | "stoichiometry";

export type ReactionSpecies = {
  id: string;
  formula: string;
  coefficient: number;
  charge: number;
  phase: ChemicalPhase;
};

export type ReactionQuantityInput = {
  speciesId: string;
  amount: number;
  unit: "mol" | "g" | "particles";
  role: "initial" | "actual-yield";
};

export type ReactionDocument = {
  version: 1;
  reactants: ReactionSpecies[];
  products: ReactionSpecies[];
  particleQuantities: Record<string, number>;
  quantityInputs: ReactionQuantityInput[];
};

export type BalanceResult =
  | { status: "balanced"; coefficients: number[] }
  | { status: "invalid" | "impossible" | "ambiguous"; message: string };

export const EMPTY_REACTION: ReactionDocument = { version: 1, reactants: [], products: [], particleQuantities: {}, quantityInputs: [] };
export const MAX_REACTION_COEFFICIENT = 9999;
export const MAX_IONIC_CHARGE = 8;

const species = (id: string, formula: string, coefficient: number, phase: ChemicalPhase = "unspecified", charge = 0): ReactionSpecies => ({ id, formula, coefficient, phase, charge });

export const REACTION_EXAMPLES: Record<string, { name: string; category: string; document: ReactionDocument }> = {
  water: { name: "Forming water", category: "Synthesis", document: { version: 1, reactants: [species("h2", "H2", 2, "gas"), species("o2", "O2", 1, "gas")], products: [species("h2o", "H2O", 2, "liquid")], particleQuantities: { h2: 5, o2: 2 }, quantityInputs: [] } },
  ammonia: { name: "Ammonia synthesis", category: "Synthesis", document: { version: 1, reactants: [species("n2", "N2", 1, "gas"), species("h2", "H2", 3, "gas")], products: [species("nh3", "NH3", 2, "gas")], particleQuantities: { n2: 2, h2: 5 }, quantityInputs: [] } },
  methane: { name: "Methane combustion", category: "Combustion", document: { version: 1, reactants: [species("ch4", "CH4", 1, "gas"), species("o2", "O2", 2, "gas")], products: [species("co2", "CO2", 1, "gas"), species("h2o", "H2O", 2, "gas")], particleQuantities: { ch4: 3, o2: 5 }, quantityInputs: [] } },
  propane: { name: "Propane combustion", category: "Combustion", document: { version: 1, reactants: [species("c3h8", "C3H8", 1, "gas"), species("o2", "O2", 5, "gas")], products: [species("co2", "CO2", 3, "gas"), species("h2o", "H2O", 4, "gas")], particleQuantities: { c3h8: 2, o2: 8 }, quantityInputs: [] } },
  magnesium: { name: "Magnesium oxidation", category: "Synthesis", document: { version: 1, reactants: [species("mg", "Mg", 2, "solid"), species("o2", "O2", 1, "gas")], products: [species("mgo", "MgO", 2, "solid")], particleQuantities: { mg: 5, o2: 2 }, quantityInputs: [] } },
  decomposition: { name: "Calcium carbonate decomposition", category: "Decomposition", document: { version: 1, reactants: [species("caco3", "CaCO3", 1, "solid")], products: [species("cao", "CaO", 1, "solid"), species("co2", "CO2", 1, "gas")], particleQuantities: { caco3: 4 }, quantityInputs: [] } },
  neutralization: { name: "Acid-base neutralization", category: "Acid-base", document: { version: 1, reactants: [species("hcl", "HCl", 1, "aqueous"), species("naoh", "NaOH", 1, "aqueous")], products: [species("nacl", "NaCl", 1, "aqueous"), species("h2o", "H2O", 1, "liquid")], particleQuantities: { hcl: 4, naoh: 3 }, quantityInputs: [] } },
  thermite: { name: "Iron oxide reduction", category: "Redox", document: { version: 1, reactants: [species("fe2o3", "Fe2O3", 1, "solid"), species("al", "Al", 2, "solid")], products: [species("fe", "Fe", 2, "solid"), species("al2o3", "Al2O3", 1, "solid")], particleQuantities: { fe2o3: 2, al: 5 }, quantityInputs: [] } },
  precipitation: { name: "Silver chloride precipitation", category: "Precipitation", document: { version: 1, reactants: [species("agno3", "AgNO3", 1, "aqueous"), species("nacl", "NaCl", 1, "aqueous")], products: [species("agcl", "AgCl", 1, "solid"), species("nano3", "NaNO3", 1, "aqueous")], particleQuantities: { agno3: 3, nacl: 4 }, quantityInputs: [] } },
  ionic: { name: "Net ionic neutralization", category: "Ionic", document: { version: 1, reactants: [species("hp", "H", 1, "aqueous", 1), species("ohm", "OH", 1, "aqueous", -1)], products: [species("h2o", "H2O", 1, "liquid")], particleQuantities: { hp: 4, ohm: 4 }, quantityInputs: [] } },
};

class Fraction {
  readonly n: bigint; readonly d: bigint;
  constructor(n: bigint | number, d: bigint | number = 1) {
    let numerator = BigInt(n), denominator = BigInt(d);
    if (denominator === 0n) throw new Error("Zero denominator.");
    if (denominator < 0n) { numerator = -numerator; denominator = -denominator; }
    const divisor = gcd(abs(numerator), denominator);
    this.n = numerator / divisor; this.d = denominator / divisor;
  }
  add(other: Fraction) { return new Fraction(this.n * other.d + other.n * this.d, this.d * other.d); }
  sub(other: Fraction) { return this.add(new Fraction(-other.n, other.d)); }
  mul(other: Fraction) { return new Fraction(this.n * other.n, this.d * other.d); }
  div(other: Fraction) { return new Fraction(this.n * other.d, this.d * other.n); }
  neg() { return new Fraction(-this.n, this.d); }
  get zero() { return this.n === 0n; }
}

const abs = (value: bigint) => value < 0n ? -value : value;
function gcd(a: bigint, b: bigint): bigint { while (b) [a, b] = [b, a % b]; return a || 1n; }
function lcm(a: bigint, b: bigint) { return abs(a * b) / gcd(a, b); }

export function speciesComposition(entry: ReactionSpecies) {
  const parsed = parseFormula(entry.formula);
  return { counts: parsed.counts, molarMass: parsed.molarMass, charge: entry.charge };
}

export function reactionConservation(document: ReactionDocument) {
  const reactants = new Map<string, number>(), products = new Map<string, number>();
  let reactantCharge = 0, productCharge = 0;
  const add = (target: Map<string, number>, entry: ReactionSpecies) => {
    const composition = speciesComposition(entry);
    composition.counts.forEach((count, symbol) => target.set(symbol, (target.get(symbol) ?? 0) + count * entry.coefficient));
    return composition.charge * entry.coefficient;
  };
  document.reactants.forEach(entry => { reactantCharge += add(reactants, entry); });
  document.products.forEach(entry => { productCharge += add(products, entry); });
  const elements = [...new Set([...reactants.keys(), ...products.keys()])].sort();
  const rows = elements.map(symbol => ({ symbol, reactants: reactants.get(symbol) ?? 0, products: products.get(symbol) ?? 0, difference: (products.get(symbol) ?? 0) - (reactants.get(symbol) ?? 0) }));
  return { rows, reactantCharge, productCharge, balanced: rows.length > 0 && rows.every(row => row.difference === 0) && reactantCharge === productCharge };
}

export function balanceReaction(document: ReactionDocument): BalanceResult {
  const all = [...document.reactants, ...document.products];
  if (!document.reactants.length || !document.products.length) return { status: "invalid", message: "Add at least one reactant and product." };
  try {
    const compositions = all.map(speciesComposition);
    const elements = [...new Set(compositions.flatMap(item => [...item.counts.keys()]))].sort();
    const rows: Fraction[][] = elements.map(symbol => compositions.map((item, index) => new Fraction((item.counts.get(symbol) ?? 0) * (index < document.reactants.length ? 1 : -1))));
    if (all.some(item => item.charge !== 0)) rows.push(compositions.map((item, index) => new Fraction(item.charge * (index < document.reactants.length ? 1 : -1))));
    const { matrix, pivots } = rref(rows);
    const free = all.map((_, index) => index).filter(index => !pivots.includes(index));
    if (!free.length) return { status: "impossible", message: "No non-zero balancing solution exists." };
    if (free.length > 1) return { status: "ambiguous", message: "This equation has multiple independent balancing solutions." };
    const vector = all.map(() => new Fraction(0)); vector[free[0]] = new Fraction(1);
    pivots.forEach((pivot, row) => { vector[pivot] = matrix[row][free[0]].neg(); });
    let denominator = 1n; vector.forEach(value => { denominator = lcm(denominator, value.d); });
    let integers = vector.map(value => value.n * (denominator / value.d));
    if (integers.every(value => value < 0n)) integers = integers.map(value => -value);
    if (integers.some(value => value <= 0n)) return { status: "impossible", message: "No positive balancing solution exists for these species." };
    const divisor = integers.reduce((current, value) => gcd(current, abs(value)), 0n) || 1n;
    const coefficients = integers.map(value => Number(value / divisor));
    if (coefficients.some(value => !Number.isSafeInteger(value) || value > MAX_REACTION_COEFFICIENT)) return { status: "invalid", message: "Balanced coefficients exceed the supported range." };
    return { status: "balanced", coefficients };
  } catch (error) { return { status: "invalid", message: error instanceof Error ? error.message : "Invalid chemical formula." }; }
}

function rref(input: Fraction[][]) {
  const matrix = input.map(row => row.slice()); const pivots: number[] = []; let row = 0;
  for (let column = 0; column < (matrix[0]?.length ?? 0) && row < matrix.length; column += 1) {
    const pivotRow = matrix.findIndex((candidate, index) => index >= row && !candidate[column].zero);
    if (pivotRow < 0) continue;
    [matrix[row], matrix[pivotRow]] = [matrix[pivotRow], matrix[row]];
    const pivot = matrix[row][column]; matrix[row] = matrix[row].map(value => value.div(pivot));
    matrix.forEach((candidate, index) => { if (index !== row && !candidate[column].zero) { const factor = candidate[column]; matrix[index] = candidate.map((value, cell) => value.sub(matrix[row][cell].mul(factor))); } });
    pivots.push(column); row += 1;
  }
  return { matrix, pivots };
}

export function particleOutcome(document: ReactionDocument) {
  const conservation = reactionConservation(document);
  if (!conservation.balanced) return { batches: 0, limiting: [] as string[], exactProportions: false, remaining: {}, products: {}, valid: false };
  const reactants = aggregateParticleSpecies(document.reactants, document.particleQuantities), products = aggregateParticleSpecies(document.products);
  const coefficientDivisor = [...reactants, ...products].reduce((current, item) => Number(gcd(BigInt(current), BigInt(item.species.coefficient))), 0) || 1;
  const reactantCoefficients = reactants.map(item => item.species.coefficient / coefficientDivisor);
  const productCoefficients = products.map(item => item.species.coefficient / coefficientDivisor);
  const available = reactants.map(item => item.quantity);
  const capacities = reactantCoefficients.map((coefficient, index) => available[index] / coefficient);
  const minimumCapacity = Math.min(...capacities);
  const batches = Math.floor(minimumCapacity);
  const limiting = reactants.filter((_, index) => Math.abs(capacities[index] - minimumCapacity) < 1e-10).map(item => item.species.id);
  const exactProportions = capacities.every(capacity => Math.abs(capacity - minimumCapacity) < 1e-10);
  const remaining = Object.fromEntries(reactants.map((item, index) => [item.species.id, available[index] - batches * reactantCoefficients[index]]));
  const formed = Object.fromEntries(products.map((item, index) => [item.species.id, batches * productCoefficients[index]]));
  return { batches, limiting, exactProportions, remaining, products: formed, valid: true };
}

const particleIdentity = (entry: ReactionSpecies) => `${entry.formula.replace(/\s/g, "")}|${entry.charge}|${entry.phase}`;
export function aggregateParticleSpecies(entries: ReactionSpecies[], quantities: Record<string, number> = {}) {
  const groups = new Map<string, { species: ReactionSpecies; memberIds: string[]; quantity: number }>();
  entries.forEach(entry => {
    const identity = particleIdentity(entry), existing = groups.get(identity), quantity = Math.max(0, Math.floor(quantities[entry.id] ?? 0));
    if (existing) { existing.species.coefficient += entry.coefficient; existing.memberIds.push(entry.id); existing.quantity += quantity; }
    else groups.set(identity, { species: { ...entry }, memberIds: [entry.id], quantity });
  });
  return [...groups.values()];
}

export function stoichiometricOutcome(document: ReactionDocument) {
  if (!reactionConservation(document).balanced) return { valid: false as const, reason: "Balance the equation before calculating." };
  const initial = new Map<string, number>();
  for (const input of document.quantityInputs.filter(item => item.role === "initial")) {
    const species = [...document.reactants, ...document.products].find(item => item.id === input.speciesId);
    if (!species || !Number.isFinite(input.amount) || input.amount < 0) continue;
    const molarMass = speciesComposition(species).molarMass;
    const moles = input.unit === "mol" ? input.amount : input.unit === "g" ? input.amount / molarMass : input.amount / 6.02214076e23;
    initial.set(species.id, moles);
  }
  const specifiedReactants = document.reactants.filter(item => initial.has(item.id));
  if (!specifiedReactants.length) return { valid: false as const, reason: "Enter at least one reactant quantity." };
  const mode = specifiedReactants.length === document.reactants.length ? "limiting" as const : "conversion" as const;
  const extent = Math.min(...specifiedReactants.map(item => initial.get(item.id)! / item.coefficient));
  const limiting = specifiedReactants.filter(item => Math.abs(initial.get(item.id)! / item.coefficient - extent) < 1e-10).map(item => item.id);
  const rows = [...document.reactants, ...document.products].map(item => {
    const side: ReactionSide = document.reactants.some(entry => entry.id === item.id) ? "reactant" : "product";
    const starting = initial.get(item.id) ?? (side === "product" ? 0 : null);
    const change = item.coefficient * extent * (side === "reactant" ? -1 : 1);
    const final = starting === null ? null : Math.max(0, starting + change);
    return { species: item, side, molarMass: speciesComposition(item).molarMass, initialMoles: starting, changeMoles: change, finalMoles: final, producedMoles: side === "product" ? change : 0 };
  });
  return { valid: true as const, mode, excessReactantIds: mode === "conversion" ? document.reactants.filter(item => !initial.has(item.id)).map(item => item.id) : [], extent, limiting, rows };
}

export function percentYield(actual: number, theoretical: number) { return theoretical > 0 && actual >= 0 ? actual / theoretical * 100 : null; }

export function parseReactionText(value: string): ReactionDocument {
  const sides = value.split(/(?:->|→|=)/);
  if (sides.length !== 2) throw new Error("Use an arrow between reactants and products.");
  let next = 1;
  const parseSide = (text: string, prefix: string) => text.split(/\s*\+\s*(?=[A-Z\d])/).map(token => token.trim()).filter(Boolean).map(token => {
    const coefficientToken = token.match(/^(\d+(?:\.\d+)?)\s*/)?.[1];
    const coefficient = coefficientToken === undefined ? 1 : Number(coefficientToken);
    if (!Number.isInteger(coefficient) || coefficient < 1 || coefficient > MAX_REACTION_COEFFICIENT) throw new Error(`Coefficients must be whole numbers from 1 to ${MAX_REACTION_COEFFICIENT}.`);
    let formula = coefficientToken === undefined ? token : token.slice(coefficientToken.length).trim();
    let phase: ChemicalPhase = "unspecified";
    const phaseMatch = formula.match(/\((s|l|g|aq)\)$/i);
    if (phaseMatch) { phase = ({ s: "solid", l: "liquid", g: "gas", aq: "aqueous" } as const)[phaseMatch[1].toLowerCase() as "s" | "l" | "g" | "aq"]; formula = formula.slice(0, phaseMatch.index).trim(); }
    let charge = 0;
    const parsedCharge = parseFormulaCharge(formula);
    charge = parsedCharge.charge; formula = parsedCharge.formula;
    if (!Number.isInteger(charge) || Math.abs(charge) > MAX_IONIC_CHARGE) throw new Error(`Ionic charges must be whole numbers from -${MAX_IONIC_CHARGE} to ${MAX_IONIC_CHARGE}.`);
    parseFormula(formula);
    return species(`${prefix}${next++}`, formula, coefficient, phase, charge);
  });
  const reactants = parseSide(sides[0], "r"), products = parseSide(sides[1], "p");
  if (!reactants.length || !products.length) throw new Error("Add species to both sides.");
  return { version: 1, reactants, products, particleQuantities: {}, quantityInputs: [] };
}

export function parseReactionDocument(value: unknown): ReactionDocument {
  if (!value || typeof value !== "object" || (value as { version?: unknown }).version !== 1) throw new Error("Unsupported reaction document.");
  const candidate = value as Partial<ReactionDocument>;
  if (!Array.isArray(candidate.reactants) || !Array.isArray(candidate.products)) throw new Error("Reaction sides must be arrays.");
  const validate = (entries: ReactionSpecies[]) => entries.map(entry => {
    if (!entry || typeof entry.id !== "string" || typeof entry.formula !== "string" || !Number.isInteger(entry.coefficient) || entry.coefficient < 1 || entry.coefficient > MAX_REACTION_COEFFICIENT || !Number.isInteger(entry.charge) || Math.abs(entry.charge) > MAX_IONIC_CHARGE || !["solid", "liquid", "gas", "aqueous", "unspecified"].includes(entry.phase)) throw new Error("Invalid reaction species.");
    parseFormula(entry.formula); return { ...entry };
  });
  const reactants = validate(candidate.reactants), products = validate(candidate.products);
  const ids = [...reactants, ...products].map(item => item.id);
  if (new Set(ids).size !== ids.length) throw new Error("Species identifiers must be unique.");
  const particleQuantities = candidate.particleQuantities && typeof candidate.particleQuantities === "object" ? Object.fromEntries(Object.entries(candidate.particleQuantities).filter(([id, amount]) => ids.includes(id) && Number.isInteger(amount) && Number(amount) >= 0).map(([id, amount]) => [id, Number(amount)])) : {};
  const quantityInputs = Array.isArray(candidate.quantityInputs) ? candidate.quantityInputs.filter(input => input && ids.includes(input.speciesId) && Number.isFinite(input.amount) && input.amount >= 0 && ["mol", "g", "particles"].includes(input.unit) && ["initial", "actual-yield"].includes(input.role)).map(input => ({ ...input })) : [];
  return { version: 1, reactants, products, particleQuantities, quantityInputs };
}

export function gradeReaction(actual: ReactionDocument, expected: ReactionDocument) {
  const key = (entry: ReactionSpecies) => `${entry.formula}|${entry.charge}|${entry.phase}`;
  const aggregate = (entries: ReactionSpecies[]) => {
    const values = new Map<string, number>();
    entries.forEach(entry => values.set(key(entry), (values.get(key(entry)) ?? 0) + entry.coefficient));
    return values;
  };
  const sameKeys = (left: Map<string, number>, right: Map<string, number>) => left.size === right.size && [...left.keys()].every(speciesKey => right.has(speciesKey));
  const actualReactants = aggregate(actual.reactants), actualProducts = aggregate(actual.products);
  const expectedReactants = aggregate(expected.reactants), expectedProducts = aggregate(expected.products);
  const normalizedBySpecies = (reactants: Map<string, number>, products: Map<string, number>) => {
    const entries: Array<[string, number]> = [
      ...[...reactants.entries()].map(([speciesKey, coefficient]): [string, number] => [`reactant:${speciesKey}`, coefficient]),
      ...[...products.entries()].map(([speciesKey, coefficient]): [string, number] => [`product:${speciesKey}`, coefficient]),
    ];
    const divisor = entries.reduce((current, [, coefficient]) => Number(gcd(BigInt(current), BigInt(coefficient))), 0) || 1;
    return new Map(entries.map(([speciesKey, coefficient]) => [speciesKey, coefficient / divisor]));
  };
  const actualCoefficients = normalizedBySpecies(actualReactants, actualProducts), expectedCoefficients = normalizedBySpecies(expectedReactants, expectedProducts);
  const ratioCorrect = actualCoefficients.size === expectedCoefficients.size && [...expectedCoefficients].every(([speciesKey, coefficient]) => actualCoefficients.get(speciesKey) === coefficient);
  const conservation = reactionConservation(actual);
  const criteria = { reactants: sameKeys(actualReactants, expectedReactants), products: sameKeys(actualProducts, expectedProducts), atomConservation: conservation.rows.length > 0 && conservation.rows.every(row => row.difference === 0), chargeConservation: conservation.reactantCharge === conservation.productCharge, coefficientRatio: ratioCorrect };
  return { criteria, score: Object.values(criteria).filter(Boolean).length / Object.keys(criteria).length };
}

function parseFormulaCharge(value: string) {
  const superscripts: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-" };
  const normalized = value.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, character => superscripts[character]);
  const caret = normalized.match(/\^(\d*)([+-])$/);
  if (caret) return { formula: normalized.slice(0, caret.index), charge: (Number(caret[1]) || 1) * (caret[2] === "+" ? 1 : -1) };
  const bracketed = normalized.match(/^(.*(?:\]|\)))(\d*)([+-])$/);
  if (bracketed) return { formula: bracketed[1], charge: (Number(bracketed[2]) || 1) * (bracketed[3] === "+" ? 1 : -1) };
  const monatomic = normalized.match(/^([A-Z][a-z]?)(\d*)([+-])$/);
  if (monatomic) return { formula: monatomic[1], charge: (Number(monatomic[2]) || 1) * (monatomic[3] === "+" ? 1 : -1) };
  if (/[+-]$/.test(normalized)) return { formula: normalized.slice(0, -1), charge: normalized.endsWith("+") ? 1 : -1 };
  return { formula: normalized, charge: 0 };
}
