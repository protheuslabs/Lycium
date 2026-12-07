import { parseFormula } from "../../chemistry-core";
import { MOLECULE_EXAMPLES, parseMoleculeDocument, type MoleculeDocument } from "./moleculeModel";

const atom = (id: string, element: string, x: number, y: number, lonePairs = 0, formalCharge = 0) => ({ id, element, x, y, formalCharge, lonePairs });
const bond = (id: string, source: string, target: string, order: 1 | 2 | 3 = 1) => ({ id, source, target, order });

export type VerifiedCompound = {
  formula: string;
  name: string;
  structure: MoleculeDocument;
  representation: "discrete-molecule";
};

export type CuratedCompound = VerifiedCompound & { structureId: string; aliases: string[]; charge: number; provenance: "curated-educational-structure" };

function compound(structureId: string, formula: string, name: string, structure: MoleculeDocument, aliases: string[] = [], charge = 0): CuratedCompound {
  return { structureId, formula, name, aliases, charge, provenance: "curated-educational-structure", structure: parseMoleculeDocument(structure), representation: "discrete-molecule" };
}

export const VERIFIED_COMPOUNDS: Record<string, VerifiedCompound> = {
  H2: { formula: "H2", name: "Hydrogen", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("h1", "H", -38, 0), atom("h2", "H", 38, 0)], bonds: [bond("b1", "h1", "h2")] } },
  F2: { formula: "F2", name: "Fluorine", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("f1", "F", -42, 0, 3), atom("f2", "F", 42, 0, 3)], bonds: [bond("b1", "f1", "f2")] } },
  Cl2: { formula: "Cl2", name: "Chlorine", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("cl1", "Cl", -46, 0, 3), atom("cl2", "Cl", 46, 0, 3)], bonds: [bond("b1", "cl1", "cl2")] } },
  HCl: { formula: "HCl", name: "Hydrogen chloride", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("h", "H", -42, 0), atom("cl", "Cl", 42, 0, 3)], bonds: [bond("b1", "h", "cl")] } },
  O2: { formula: "O2", name: "Oxygen", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("o1", "O", -42, 0, 2), atom("o2", "O", 42, 0, 2)], bonds: [bond("b1", "o1", "o2", 2)] } },
  N2: { formula: "N2", name: "Nitrogen", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("n1", "N", -42, 0, 1), atom("n2", "N", 42, 0, 1)], bonds: [bond("b1", "n1", "n2", 3)] } },
  H2O: { formula: "H2O", name: "Water", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.water },
  NH3: { formula: "NH3", name: "Ammonia", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.ammonia },
  CH4: { formula: "CH4", name: "Methane", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.methane },
  CO2: { formula: "CO2", name: "Carbon dioxide", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.carbonDioxide },
  C2H4: { formula: "C2H4", name: "Ethene", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.ethene },
  CH3OH: { formula: "CH3OH", name: "Methanol", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.methanol },
  C3H8: { formula: "C3H8", name: "Propane", representation: "discrete-molecule", structure: { version: 1, atoms: [
    atom("c1", "C", -82, 0), atom("c2", "C", 0, 0), atom("c3", "C", 82, 0),
    atom("h1", "H", -130, -65), atom("h2", "H", -145, 25), atom("h3", "H", -82, 78),
    atom("h4", "H", -22, -72), atom("h5", "H", 22, 72),
    atom("h6", "H", 130, 65), atom("h7", "H", 145, -25), atom("h8", "H", 82, -78),
  ], bonds: [
    bond("b1", "c1", "c2"), bond("b2", "c2", "c3"), bond("b3", "c1", "h1"), bond("b4", "c1", "h2"), bond("b5", "c1", "h3"),
    bond("b6", "c2", "h4"), bond("b7", "c2", "h5"), bond("b8", "c3", "h6"), bond("b9", "c3", "h7"), bond("b10", "c3", "h8"),
  ] } },
};

const makeAtom = atom;
const makeBond = bond;

export const CURATED_COMPOUNDS: CuratedCompound[] = [
  ...Object.entries(VERIFIED_COMPOUNDS).map(([key, item]) => compound(`lycium:${key.toLowerCase()}`, item.formula, item.name, item.structure, [key, item.name])),
  compound("lycium:h2o2", "H2O2", "Hydrogen peroxide", { version: 1, atoms: [makeAtom("o1", "O", -44, 0, 2), makeAtom("o2", "O", 44, 0, 2), makeAtom("h1", "H", -90, -38), makeAtom("h2", "H", 90, 38)], bonds: [makeBond("b1", "o1", "o2"), makeBond("b2", "o1", "h1"), makeBond("b3", "o2", "h2")] }, ["hydrogen peroxide"]),
  compound("lycium:c2h6", "C2H6", "Ethane", { version: 1, atoms: [makeAtom("c1", "C", -42, 0), makeAtom("c2", "C", 42, 0), makeAtom("h1", "H", -92, -48), makeAtom("h2", "H", -92, 0), makeAtom("h3", "H", -92, 48), makeAtom("h4", "H", 92, -48), makeAtom("h5", "H", 92, 0), makeAtom("h6", "H", 92, 48)], bonds: [makeBond("b1", "c1", "c2"), makeBond("b2", "c1", "h1"), makeBond("b3", "c1", "h2"), makeBond("b4", "c1", "h3"), makeBond("b5", "c2", "h4"), makeBond("b6", "c2", "h5"), makeBond("b7", "c2", "h6")] }, ["ethane"]),
  compound("lycium:c2h2", "C2H2", "Ethyne", { version: 1, atoms: [makeAtom("c1", "C", -42, 0), makeAtom("c2", "C", 42, 0), makeAtom("h1", "H", -98, 0), makeAtom("h2", "H", 98, 0)], bonds: [makeBond("b1", "c1", "c2", 3), makeBond("b2", "c1", "h1"), makeBond("b3", "c2", "h2")] }, ["acetylene", "ethyne"]),
  compound("lycium:nh4-plus", "NH4+", "Ammonium", { version: 1, atoms: MOLECULE_EXAMPLES.ammonium.atoms, bonds: MOLECULE_EXAMPLES.ammonium.bonds }, ["ammonium ion"], 1),
  compound("lycium:h3o-plus", "H3O+", "Hydronium", { version: 1, atoms: [makeAtom("o", "O", 0, 0, 1, 1), makeAtom("h1", "H", -70, -42), makeAtom("h2", "H", 70, -42), makeAtom("h3", "H", 0, 82)], bonds: [makeBond("b1", "o", "h1"), makeBond("b2", "o", "h2"), makeBond("b3", "o", "h3")] }, ["hydronium ion"], 1),
  compound("lycium:ethanol", "C2H6O", "Ethanol", { version: 1, atoms: [makeAtom("c1", "C", -50, 0), makeAtom("c2", "C", 30, 0), makeAtom("o", "O", 102, 0, 2), makeAtom("h1", "H", -95, -48), makeAtom("h2", "H", -95, 0), makeAtom("h3", "H", -95, 48), makeAtom("h4", "H", 30, -52), makeAtom("h5", "H", 30, 52), makeAtom("h6", "H", 150, 0)], bonds: [makeBond("b1", "c1", "c2"), makeBond("b2", "c2", "o"), makeBond("b3", "c1", "h1"), makeBond("b4", "c1", "h2"), makeBond("b5", "c1", "h3"), makeBond("b6", "c2", "h4"), makeBond("b7", "c2", "h5"), makeBond("b8", "o", "h6")] }, ["CH3CH2OH", "ethyl alcohol"]),
  compound("lycium:dimethyl-ether", "C2H6O", "Dimethyl ether", { version: 1, atoms: [makeAtom("c1", "C", -76, 0), makeAtom("o", "O", 0, 0, 2), makeAtom("c2", "C", 76, 0), makeAtom("h1", "H", -118, -44), makeAtom("h2", "H", -118, 0), makeAtom("h3", "H", -118, 44), makeAtom("h4", "H", 118, -44), makeAtom("h5", "H", 118, 0), makeAtom("h6", "H", 118, 44)], bonds: [makeBond("b1", "c1", "o"), makeBond("b2", "o", "c2"), makeBond("b3", "c1", "h1"), makeBond("b4", "c1", "h2"), makeBond("b5", "c1", "h3"), makeBond("b6", "c2", "h4"), makeBond("b7", "c2", "h5"), makeBond("b8", "c2", "h6")] }, ["methoxymethane"]),
];

export type CompoundResolution =
  | { status: "match"; compound: CuratedCompound }
  | { status: "ambiguous"; formula: string; charge: number; alternatives: CuratedCompound[] }
  | { status: "unsupported"; formula: string; charge: number }
  | { status: "invalid"; message: string };

function normalizeFormulaInput(input: string): { formula: string; charge: number } {
  const normalized = input.trim().replace(/[₀-₉]/g, digit => String("₀₁₂₃₄₅₆₇₈₉".indexOf(digit))).replace(/−/g, "-");
  if (normalized.length > 128) throw new Error("Input is too long. Use a compound name or a formula with at most 128 characters.");
  if (!normalized) throw new Error("Enter a compound name or formula, such as H₂O or NH₄⁺.");
  const superscript = normalized.match(/\^(\d*)([+-])$/);
  if (superscript) {
    const magnitude = superscript[1] ? Number(superscript[1]) : 1;
    if (!Number.isSafeInteger(magnitude) || magnitude < 1 || magnitude > 8) throw new Error("Charge must be between 1 and 8. Example: SO₄^2−.");
    return { formula: normalized.slice(0, superscript.index).trim(), charge: superscript[2] === "+" ? magnitude : -magnitude };
  }
  const compact = normalized.match(/([+-])$/);
  if (compact) {
    const formula = normalized.slice(0, -1).trim();
    if (/^[A-Z][a-z]?\d+$/.test(formula)) throw new Error("This charge notation is ambiguous. Use a caret, for example Fe^3+.");
    return { formula, charge: compact[1] === "+" ? 1 : -1 };
  }
  const unicodeCharge = normalized.match(/([⁰¹²³⁴⁵⁶⁷⁸⁹]*)([⁺⁻])$/);
  if (unicodeCharge) {
    const magnitude = unicodeCharge[1] ? Number(unicodeCharge[1].replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, digit => String("⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(digit)))) : 1;
    if (magnitude < 1 || magnitude > 8) throw new Error("Charge must be between 1 and 8.");
    const formula = normalized.slice(0, unicodeCharge.index).replace(/[₀-₉]/g, digit => String("₀₁₂₃₄₅₆₇₈₉".indexOf(digit)));
    return { formula, charge: unicodeCharge[2] === "⁺" ? magnitude : -magnitude };
  }
  return { formula: normalized, charge: 0 };
}

function compositionKey(formula: string) {
  const counts = parseFormula(formula).counts;
  const atomCount = [...counts.values()].reduce((total, count) => total + count, 0);
  if (!Number.isSafeInteger(atomCount) || atomCount > 200) throw new Error("This formula exceeds the 200-atom limit for verified structures.");
  return [...counts].sort(([left], [right]) => left.localeCompare(right)).map(([element, count]) => `${element}:${count}`).join("|");
}

export function resolveCompound(input: string): CompoundResolution {
  let parsed: { formula: string; charge: number };
  try { parsed = normalizeFormulaInput(input); } catch (error) { return { status: "invalid", message: error instanceof Error ? error.message : "Invalid compound input." }; }
  const compact = parsed.formula.replace(/\s/g, "").toLocaleLowerCase();
  const named = CURATED_COMPOUNDS.filter(item => item.charge === parsed.charge && [item.name, ...item.aliases].some(alias => alias.replace(/\s/g, "").toLocaleLowerCase() === compact));
  if (named.length === 1) return { status: "match", compound: { ...named[0], structure: structuredClone(named[0].structure) } };
  let key: string;
  try { key = compositionKey(parsed.formula); } catch (error) { return { status: "invalid", message: error instanceof Error ? error.message : "Invalid chemical formula." }; }
  const matches = named.length ? named : CURATED_COMPOUNDS.filter(item => item.charge === parsed.charge && compositionKey(item.formula.replace(/[+-]$/, "")) === key);
  if (matches.length === 1) return { status: "match", compound: { ...matches[0], structure: structuredClone(matches[0].structure) } };
  if (matches.length > 1) return { status: "ambiguous", formula: parsed.formula, charge: parsed.charge, alternatives: matches.map(item => ({ ...item, structure: structuredClone(item.structure) })) };
  return { status: "unsupported", formula: parsed.formula, charge: parsed.charge };
}

export function verifiedCompound(species: { formula: string; charge?: number }) {
  if ((species.charge ?? 0) !== 0) return null;
  return VERIFIED_COMPOUNDS[species.formula.replace(/\s/g, "")] ?? null;
}
