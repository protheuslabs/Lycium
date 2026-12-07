import type { MoleculeDocument } from "./moleculeModel";

export type MoleculeTransition = {
  atoms: Array<{ id: string; element: string; from: { x: number; y: number; opacity: number }; to: { x: number; y: number; opacity: number }; fromFormalCharge: number; toFormalCharge: number; fromLonePairs: number; toLonePairs: number; kind: "enter" | "exit" | "move" | "stable" }>;
  bonds: Array<{ id: string; fromOrder: number; toOrder: number; from: {source:string;target:string}; to: {source:string;target:string}; kind: "enter" | "exit" | "change" | "stable" }>;
};

export function diffMolecules(from: MoleculeDocument, to: MoleculeDocument, explicitMap?: Record<string, string>): MoleculeTransition {
  const oldById = new Map(from.atoms.map(atom => [atom.id, atom]));
  const newById = new Map(to.atoms.map(atom => [atom.id, atom]));
  const mapping = new Map<string, string>();
  if (explicitMap) {
    const targets = Object.values(explicitMap);
    if (new Set(targets).size !== targets.length || Object.entries(explicitMap).some(([a, b]) => !oldById.has(a) || !newById.has(b) || oldById.get(a)!.element !== newById.get(b)!.element)) throw new Error("Atom map must be a same-element bijection.");
    Object.entries(explicitMap).forEach(([a, b]) => mapping.set(a, b));
  } else from.atoms.forEach(atom => { if (newById.get(atom.id)?.element === atom.element) mapping.set(atom.id, atom.id); });
  const atoms: MoleculeTransition["atoms"] = [];
  for (const atom of from.atoms) {
    const targetId = mapping.get(atom.id), target = targetId ? newById.get(targetId) : undefined;
    const sameElement = target?.element === atom.element;
    if (!sameElement) atoms.push({ id: atom.id, element: atom.element, from: { x: atom.x, y: atom.y, opacity: 1 }, to: { x: atom.x, y: atom.y, opacity: 0 }, fromFormalCharge: atom.formalCharge, toFormalCharge: atom.formalCharge, fromLonePairs: atom.lonePairs, toLonePairs: atom.lonePairs, kind: "exit" });
    else atoms.push({ id: atom.id, element: atom.element, from: { x: atom.x, y: atom.y, opacity: 1 }, to: { x: target!.x, y: target!.y, opacity: 1 }, fromFormalCharge: atom.formalCharge, toFormalCharge: target!.formalCharge, fromLonePairs: atom.lonePairs, toLonePairs: target!.lonePairs, kind: atom.x !== target!.x || atom.y !== target!.y ? "move" : "stable" });
  }
  for (const atom of to.atoms) if (!oldById.has(atom.id) || oldById.get(atom.id)!.element !== atom.element) atoms.push({ id: atom.id, element: atom.element, from: { x: atom.x, y: atom.y, opacity: 0 }, to: { x: atom.x, y: atom.y, opacity: 1 }, fromFormalCharge: atom.formalCharge, toFormalCharge: atom.formalCharge, fromLonePairs: atom.lonePairs, toLonePairs: atom.lonePairs, kind: "enter" });
  const bondKey = (a: string, b: string) => [a, b].sort().join("\0");
  const mappedOldBonds = new Map<string, MoleculeDocument["bonds"][number]>();
  const newBonds = new Map(to.bonds.map(b => [bondKey(b.source,b.target), b]));
  const bonds: MoleculeTransition["bonds"] = [];
  for (const bond of from.bonds) {
    const source = mapping.get(bond.source), target = mapping.get(bond.target);
    if (!source || !target) {
      bonds.push({ id: `exit:${bond.id}`, fromOrder: bond.order, toOrder: 0, from: { source: bond.source, target: bond.target }, to: { source: bond.source, target: bond.target }, kind: "exit" });
    } else mappedOldBonds.set(bondKey(source, target), bond);
  }
  for (const [key,b] of mappedOldBonds) { const n = newBonds.get(key), source=mapping.get(b.source)!, target=mapping.get(b.target)!; bonds.push({ id: n?.id ?? b.id, fromOrder: b.order, toOrder: n?.order ?? 0, from:{source:b.source,target:b.target}, to:{source:n?.source??source,target:n?.target??target}, kind: !n ? "exit" : b.order !== n.order ? "change" : "stable" }); }
  for (const [key,b] of newBonds) if (!mappedOldBonds.has(key)) bonds.push({ id: b.id, fromOrder: 0, toOrder: b.order, from:{source:b.source,target:b.target}, to:{source:b.source,target:b.target}, kind: "enter" });
  return { atoms, bonds };
}
