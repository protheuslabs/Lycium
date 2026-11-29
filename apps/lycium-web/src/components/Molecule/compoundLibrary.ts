import { MOLECULE_EXAMPLES, type MoleculeDocument } from "./moleculeModel";

const atom = (id: string, element: string, x: number, y: number, lonePairs = 0) => ({ id, element, x, y, formalCharge: 0, lonePairs });
const bond = (id: string, source: string, target: string, order: 1 | 2 | 3 = 1) => ({ id, source, target, order });

export type VerifiedCompound = { formula: string; name: string; structure: MoleculeDocument; representation: "discrete-molecule" };

export const VERIFIED_COMPOUNDS: Record<string, VerifiedCompound> = {
  H2: { formula: "H2", name: "Hydrogen", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("h1", "H", -38, 0), atom("h2", "H", 38, 0)], bonds: [bond("b1", "h1", "h2")] } },
  O2: { formula: "O2", name: "Oxygen", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("o1", "O", -42, 0, 2), atom("o2", "O", 42, 0, 2)], bonds: [bond("b1", "o1", "o2", 2)] } },
  N2: { formula: "N2", name: "Nitrogen", representation: "discrete-molecule", structure: { version: 1, atoms: [atom("n1", "N", -42, 0, 1), atom("n2", "N", 42, 0, 1)], bonds: [bond("b1", "n1", "n2", 3)] } },
  H2O: { formula: "H2O", name: "Water", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.water },
  NH3: { formula: "NH3", name: "Ammonia", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.ammonia },
  CH4: { formula: "CH4", name: "Methane", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.methane },
  CO2: { formula: "CO2", name: "Carbon dioxide", representation: "discrete-molecule", structure: MOLECULE_EXAMPLES.carbonDioxide },
};

export function verifiedCompound(species: { formula: string; charge?: number }) {
  if ((species.charge ?? 0) !== 0) return null;
  return VERIFIED_COMPOUNDS[species.formula.replace(/\s/g, "")] ?? null;
}
