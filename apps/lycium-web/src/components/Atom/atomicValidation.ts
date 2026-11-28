import type { AtomicDocument, OrbitalOccupancy } from "./atomicModel";
import { atomicProperties, groundStateOrbitals, orbitalElectronCount } from "./atomicModel";

export type AtomicValidation = { status: "valid" | "invalid" | "unsupported"; issues: string[] };

export function validatePauli(orbitals: OrbitalOccupancy[]) {
  const issues: string[] = [];
  orbitals.forEach(subshell => {
    subshell.orbitals.forEach((orbital, index) => {
      if (orbital.length > 2) issues.push(`${subshell.subshell} orbital ${index + 1} exceeds two electrons.`);
      if (orbital.length === 2 && orbital[0] === orbital[1]) issues.push(`${subshell.subshell} orbital ${index + 1} violates the Pauli exclusion principle.`);
    });
  });
  return issues;
}

export function validateHund(orbitals: OrbitalOccupancy[]) {
  const issues: string[] = [];
  orbitals.forEach(subshell => {
    const singly = subshell.orbitals.filter(orbital => orbital.length === 1);
    const paired = subshell.orbitals.filter(orbital => orbital.length === 2);
    if (paired.length && subshell.orbitals.some(orbital => orbital.length === 0)) issues.push(`${subshell.subshell} violates Hund's rule.`);
    if (singly.length > 1 && new Set(singly.map(orbital => orbital[0])).size > 1) issues.push(`${subshell.subshell} singly occupied orbitals must have parallel spins.`);
  });
  return issues;
}

function validateGroundState(orbitals: OrbitalOccupancy[], protons: number, electrons: number): AtomicValidation {
  const expected = groundStateOrbitals(protons, electrons);
  if (expected.status === "unsupported") return { status: "unsupported", issues: [expected.message ?? "Ground-state validation is unavailable."] };
  const counts = (items: OrbitalOccupancy[]) => new Map(items.map(item => [item.subshell, item.orbitals.reduce((sum, orbital) => sum + orbital.length, 0)]));
  const actual = counts(orbitals), target = counts(expected.orbitals);
  const invalid = [...new Set([...actual.keys(), ...target.keys()])].some(label => (actual.get(label) ?? 0) !== (target.get(label) ?? 0));
  return { status: invalid ? "invalid" : "valid", issues: invalid ? ["Subshell occupancy does not match the supported ground state."] : [] };
}

export function validateOrbitals(orbitals: OrbitalOccupancy[], options: { groundStateFor?: { protons: number; electrons: number } } = {}): AtomicValidation {
  const issues = [...validatePauli(orbitals), ...validateHund(orbitals)];
  if (options.groundStateFor) {
    const ground = validateGroundState(orbitals, options.groundStateFor.protons, options.groundStateFor.electrons);
    if (ground.status === "unsupported") return ground;
    issues.push(...ground.issues);
  }
  return { status: issues.length ? "invalid" : "valid", issues };
}

export type AtomicRequirements = Partial<{ protons: number; neutrons: number; electrons: number; elementSymbol: string; massNumber: number; charge: number; requirePauli: boolean; requireHund: boolean; requireGroundState: boolean }>;
export type AtomicGrade = { correct: boolean; credit: number; criteria: { id: string; correct: boolean; message: string }[] };

export function gradeAtomicDocument(document: AtomicDocument, requirements: AtomicRequirements): AtomicGrade {
  const properties = atomicProperties(document), criteria: AtomicGrade["criteria"] = [];
  const check = (id: string, actual: unknown, expected: unknown) => criteria.push({ id, correct: actual === expected, message: actual === expected ? `${id} is correct.` : `Expected ${id} ${expected}.` });
  if (requirements.protons !== undefined) check("protons", document.protons, requirements.protons);
  if (requirements.neutrons !== undefined) check("neutrons", document.neutrons, requirements.neutrons);
  if (requirements.electrons !== undefined) check("electrons", document.electrons, requirements.electrons);
  if (requirements.elementSymbol !== undefined) check("element", properties.element?.symbol, requirements.elementSymbol);
  if (requirements.massNumber !== undefined) check("mass number", properties.massNumber, requirements.massNumber);
  if (requirements.charge !== undefined) check("charge", properties.charge, requirements.charge);
  if (requirements.requirePauli) { const issues = validatePauli(document.orbitals); criteria.push({ id:"Pauli principle",correct:!issues.length,message:issues.length ? issues.join(" ") : "Pauli exclusion principle is satisfied." }); }
  if (requirements.requireHund) { const issues = validateHund(document.orbitals); criteria.push({ id:"Hund's rule",correct:!issues.length,message:issues.length ? issues.join(" ") : "Hund's rule is satisfied." }); }
  if (requirements.requireGroundState) {
    const validation = validateGroundState(document.orbitals,document.protons,document.electrons);
    criteria.push({ id:"ground state",correct:validation.status === "valid",message:validation.status === "valid" ? "Ground-state occupancy is correct." : validation.issues.join(" ") });
  }
  if (document.orbitalSource === "manual" && orbitalElectronCount(document.orbitals) !== document.electrons) criteria.push({ id: "electron total", correct: false, message: "Orbital and particle electron totals do not match." });
  const earned = criteria.filter(item => item.correct).length;
  return { correct: criteria.length > 0 && earned === criteria.length, credit: criteria.length ? earned / criteria.length : 0, criteria };
}
