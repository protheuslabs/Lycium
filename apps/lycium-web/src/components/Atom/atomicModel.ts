import { getElement } from "../../chemistry-core";

export type ElectronSpin = "up" | "down";
export type SubshellLabel = `${number}${"s" | "p" | "d" | "f"}`;
export type OrbitalOccupancy = { subshell: SubshellLabel; orbitals: ElectronSpin[][] };
export type AtomicDocument = {
  version: 1;
  protons: number;
  neutrons: number;
  electrons: number;
  orbitals: OrbitalOccupancy[];
  orbitalSource: "generated" | "manual";
};

export const EMPTY_ATOM: AtomicDocument = { version: 1, protons: 0, neutrons: 0, electrons: 0, orbitals: [], orbitalSource: "generated" };

export const SUBSHELL_DEFINITIONS: { label: SubshellLabel; n: number; l: number; orbitals: number }[] = [
  ["1s",1,0,1],["2s",2,0,1],["2p",2,1,3],["3s",3,0,1],["3p",3,1,3],["4s",4,0,1],["3d",3,2,5],["4p",4,1,3],
  ["5s",5,0,1],["4d",4,2,5],["5p",5,1,3],["6s",6,0,1],["4f",4,3,7],["5d",5,2,5],["6p",6,1,3],["7s",7,0,1],["5f",5,3,7],["6d",6,2,5],["7p",7,1,3],
].map(([label,n,l,orbitals]) => ({ label: label as SubshellLabel, n: n as number, l: l as number, orbitals: orbitals as number }));
const UNVERIFIED_EXCEPTION_ELEMENTS = new Set([41,42,44,45,46,47,57,58,64,78,79,89,90,91,92,93,96,103]);

export function subshellDefinition(label: SubshellLabel) { return SUBSHELL_DEFINITIONS.find(item => item.label === label) ?? null; }
export function orbitalElectronCount(orbitals: OrbitalOccupancy[]) { return orbitals.reduce((sum, subshell) => sum + subshell.orbitals.reduce((count, orbital) => count + orbital.length, 0), 0); }

function occupancy(label: SubshellLabel, count: number): OrbitalOccupancy {
  const definition = subshellDefinition(label)!;
  const orbitals: ElectronSpin[][] = Array.from({ length: definition.orbitals }, () => []);
  for (let index = 0; index < Math.min(count, definition.orbitals); index += 1) orbitals[index].push("up");
  for (let index = definition.orbitals; index < count; index += 1) orbitals[index - definition.orbitals].push("down");
  return { subshell: label, orbitals };
}

function countsFromAufbau(electrons: number) {
  let remaining = electrons;
  const counts = new Map<SubshellLabel, number>();
  for (const item of SUBSHELL_DEFINITIONS) {
    const count = Math.min(remaining, item.orbitals * 2);
    if (count) counts.set(item.label, count);
    remaining -= count;
    if (remaining <= 0) break;
  }
  return { counts, remaining };
}

export function groundStateOrbitals(protons: number, electrons = protons): { status: "supported" | "unsupported"; orbitals: OrbitalOccupancy[]; message?: string } {
  if (!Number.isInteger(electrons) || electrons < 0 || electrons > 118) return { status: "unsupported", orbitals: [], message: "Electron count is outside the supported range." };
  if (UNVERIFIED_EXCEPTION_ELEMENTS.has(protons)) return { status:"unsupported",orbitals:[],message:"This element has an irregular ground state that is not yet verified in Atom Studio." };
  const neutral = countsFromAufbau(protons);
  if (neutral.remaining) return { status: "unsupported", orbitals: [], message: "Ground-state filling is unavailable for this element." };
  if (protons === 24) { neutral.counts.set("4s", 1); neutral.counts.set("3d", 5); }
  if (protons === 29) { neutral.counts.set("4s", 1); neutral.counts.set("3d", 10); }
  if (electrons < protons) {
    let remove = protons - electrons;
    while (remove > 0) {
      const occupied = [...neutral.counts.entries()].filter(([, count]) => count > 0).sort(([left], [right]) => {
        const a = subshellDefinition(left)!, b = subshellDefinition(right)!;
        return b.n - a.n || b.l - a.l;
      })[0];
      if (!occupied) return { status: "unsupported", orbitals: [], message: "Ion configuration is outside the supported range." };
      const decrement = Math.min(remove, occupied[1]);
      neutral.counts.set(occupied[0], occupied[1] - decrement); remove -= decrement;
    }
  } else if (electrons > protons) {
    const extra = countsFromAufbau(electrons);
    if (extra.remaining) return { status: "unsupported", orbitals: [], message: "Ion configuration is outside the supported range." };
    neutral.counts.clear(); extra.counts.forEach((count, label) => neutral.counts.set(label, count));
  }
  return { status: "supported", orbitals: SUBSHELL_DEFINITIONS.flatMap(item => neutral.counts.get(item.label) ? [occupancy(item.label, neutral.counts.get(item.label)!)] : []) };
}

export function adjustManualElectronCount(orbitals: OrbitalOccupancy[], delta: number) {
  const byLabel = new Map(orbitals.map(item => [item.subshell, { ...item, orbitals: item.orbitals.map(box => [...box]) }]));
  const ensure = (label: SubshellLabel) => {
    const existing = byLabel.get(label);
    if (existing) return existing;
    const definition = subshellDefinition(label)!;
    const created: OrbitalOccupancy = { subshell: label, orbitals: Array.from({ length: definition.orbitals }, () => []) };
    byLabel.set(label, created);
    return created;
  };
  if (delta > 0) {
    for (let step = 0; step < delta; step += 1) {
      const target = SUBSHELL_DEFINITIONS.map(item => ensure(item.label)).find(item => item.orbitals.some(box => box.length < 2));
      if (!target) break;
      const empty = target.orbitals.find(box => box.length === 0);
      if (empty) empty.push("up");
      else {
        const single = target.orbitals.find(box => box.length === 1)!;
        single.push(single[0] === "up" ? "down" : "up");
      }
    }
  } else {
    for (let step = 0; step < Math.abs(delta); step += 1) {
      const target = [...SUBSHELL_DEFINITIONS].reverse().map(item => byLabel.get(item.label)).find(item => item?.orbitals.some(box => box.length));
      if (!target) break;
      const occupied = [...target.orbitals].reverse().find(box => box.length)!;
      occupied.pop();
    }
  }
  return SUBSHELL_DEFINITIONS.flatMap(item => {
    const value = byLabel.get(item.label);
    return value && value.orbitals.some(box => box.length) ? [value] : [];
  });
}

export function createAtomicDocument(protons: number, neutrons: number, electrons = protons): AtomicDocument {
  const ground = groundStateOrbitals(protons, electrons);
  return { version: 1, protons, neutrons, electrons, orbitals: ground.orbitals, orbitalSource: "generated" };
}

export const ATOM_EXAMPLES: Record<string, AtomicDocument> = {
  hydrogen: createAtomicDocument(1, 0, 1),
  carbon12: createAtomicDocument(6, 6, 6),
  oxygen18: createAtomicDocument(8, 10, 8),
  sodiumIon: createAtomicDocument(11, 12, 10),
  chloride: createAtomicDocument(17, 18, 18),
};

export interface IsotopePreset {
  massNumber: number;
  neutrons: number;
  label: string;
}

const NOTABLE_ISOTOPES: Record<number, number[]> = {
  1: [1, 2, 3],
  2: [3, 4],
  3: [6, 7],
  5: [10, 11],
  6: [12, 13, 14],
  7: [14, 15],
  8: [16, 17, 18],
  11: [23],
  12: [24, 25, 26],
  17: [35, 37],
  19: [39, 40, 41],
  26: [54, 56, 57, 58],
  29: [63, 65],
  35: [79, 81],
  53: [127, 131],
  92: [235, 238],
};

export function elementIsotopes(protons: number): IsotopePreset[] {
  const element = getElement(protons);
  if (!element) return [];
  const baseMass = Math.max(protons, Math.round(element.atomicWeight.value));
  const masses = new Set<number>(NOTABLE_ISOTOPES[protons] ?? [baseMass - 1, baseMass, baseMass + 1, baseMass + 2]);
  return [...masses]
    .filter(mass => Number.isInteger(mass) && mass >= protons)
    .sort((a, b) => a - b)
    .map(massNumber => ({
      massNumber,
      neutrons: massNumber - protons,
      label: `${element.symbol}-${massNumber}`,
    }));
}

export function atomicProperties(document: AtomicDocument) {
  const element = getElement(document.protons);
  const massNumber = document.protons + document.neutrons;
  const charge = document.protons - document.electrons;
  const symbol = element?.symbol ?? "?";
  const chargeText = charge === 0 ? "" : `${Math.abs(charge) === 1 ? "" : Math.abs(charge)}${charge > 0 ? "+" : "−"}`;
  return { element, atomicNumber: document.protons, massNumber, charge, isotopeNotation: element ? `^${massNumber}_${document.protons}${symbol}` : "—", ionNotation: element ? `${symbol}${chargeText}` : "—", shellTotals: shellTotals(document.orbitals) };
}

export function shellTotals(orbitals: OrbitalOccupancy[]) {
  const totals = new Map<number, number>();
  orbitals.forEach(item => { const n = Number(item.subshell[0]); totals.set(n, (totals.get(n) ?? 0) + item.orbitals.reduce((sum, orbital) => sum + orbital.length, 0)); });
  return [...totals.entries()].sort(([a], [b]) => a - b).map(([, count]) => count);
}

export function fullConfiguration(orbitals: OrbitalOccupancy[]) {
  return orbitals.flatMap(item => { const count = item.orbitals.reduce((sum, orbital) => sum + orbital.length, 0); return count ? [`${item.subshell}${count}`] : []; }).join(" ") || "—";
}

const NOBLE_GASES = [{ electrons: 86, symbol: "Rn" }, { electrons: 54, symbol: "Xe" }, { electrons: 36, symbol: "Kr" }, { electrons: 18, symbol: "Ar" }, { electrons: 10, symbol: "Ne" }, { electrons: 2, symbol: "He" }];
export function nobleGasConfiguration(orbitals: OrbitalOccupancy[]) {
  const total = orbitalElectronCount(orbitals);
  const actualCounts = new Map(orbitals.map(item => [item.subshell, item.orbitals.reduce((sum, orbital) => sum + orbital.length, 0)]));
  const core = NOBLE_GASES.find(item => {
    if (item.electrons >= total) return false;
    const expected = groundStateOrbitals(item.electrons, item.electrons);
    return expected.status === "supported" && expected.orbitals.every(entry => actualCounts.get(entry.subshell) === entry.orbitals.reduce((sum, orbital) => sum + orbital.length, 0));
  });
  if (!core) return fullConfiguration(orbitals);
  const coreOrbitals = groundStateOrbitals(core.electrons, core.electrons).orbitals;
  const coreCounts = new Map(coreOrbitals.map(item => [item.subshell, item.orbitals.reduce((sum, orbital) => sum + orbital.length, 0)]));
  const remainder = orbitals.flatMap(item => { const count = item.orbitals.reduce((sum, orbital) => sum + orbital.length, 0) - (coreCounts.get(item.subshell) ?? 0); return count > 0 ? [`${item.subshell}${count}`] : []; });
  return `[${core.symbol}] ${remainder.join(" ")}`.trim();
}

export function parseAtomicDocument(value: unknown): AtomicDocument {
  if (!value || typeof value !== "object") throw new Error("Invalid atomic document.");
  const item = value as Partial<AtomicDocument>;
  if (item.version !== 1 || !Number.isInteger(item.protons) || item.protons! < 0 || item.protons! > 118 || !Number.isInteger(item.neutrons) || item.neutrons! < 0 || !Number.isInteger(item.electrons) || item.electrons! < 0 || !Array.isArray(item.orbitals) || !["generated", "manual"].includes(String(item.orbitalSource))) throw new Error("Invalid atomic document.");
  item.orbitals.forEach(orbital => {
    const definition = subshellDefinition(orbital.subshell);
    if (!definition || !Array.isArray(orbital.orbitals) || orbital.orbitals.length !== definition.orbitals || orbital.orbitals.some(box => !Array.isArray(box) || box.length > 2 || box.some(spin => spin !== "up" && spin !== "down"))) throw new Error("Invalid orbital occupancy.");
  });
  return item as AtomicDocument;
}
