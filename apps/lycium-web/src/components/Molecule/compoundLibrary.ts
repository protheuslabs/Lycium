import { MOLECULE_EXAMPLES, type MoleculeDocument } from "./moleculeModel";

const atom = (id: string, element: string, x: number, y: number, lonePairs = 0) => ({ id, element, x, y, formalCharge: 0, lonePairs });
const bond = (id: string, source: string, target: string, order: 1 | 2 | 3 = 1) => ({ id, source, target, order });

export type VerifiedCompound = { formula: string; name: string; structure: MoleculeDocument; representation: "discrete-molecule" };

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

export function verifiedCompound(species: { formula: string; charge?: number }) {
  if ((species.charge ?? 0) !== 0) return null;
  return VERIFIED_COMPOUNDS[species.formula.replace(/\s/g, "")] ?? null;
}
