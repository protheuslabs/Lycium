import { describe, expect, it } from "vitest";
import { adjustManualElectronCount, atomicProperties, createAtomicDocument, elementIsotopes, fullConfiguration, groundStateOrbitals, nobleGasConfiguration, orbitalElectronCount, parseAtomicDocument, type AtomicDocument, type OrbitalOccupancy } from "./atomicModel";
import { gradeAtomicDocument, validateOrbitals } from "./atomicValidation";
import { resolveAtomAssistance } from "./atomConfig";

describe("atomic documents", () => {
  it("derives element, isotope, neutral, and ion properties", () => {
    const carbon12 = createAtomicDocument(6,6,6), oxygen18 = createAtomicDocument(8,10,8), magnesiumIon = createAtomicDocument(12,12,10), chloride = createAtomicDocument(17,18,18);
    expect(atomicProperties(carbon12)).toMatchObject({ atomicNumber:6,massNumber:12,charge:0,isotopeNotation:"^12_6C",ionNotation:"C" });
    expect(atomicProperties(oxygen18).element?.name).toBe("Oxygen");
    expect(atomicProperties(magnesiumIon).ionNotation).toBe("Mg2+");
    expect(atomicProperties(chloride).ionNotation).toBe("Cl−");
  });

  it.each([
    [1,1,"1s1"],[2,2,"1s2"],[6,6,"1s2 2s2 2p2"],[7,7,"1s2 2s2 2p3"],[8,8,"1s2 2s2 2p4"],
    [11,11,"1s2 2s2 2p6 3s1"],[17,17,"1s2 2s2 2p6 3s2 3p5"],
    [24,24,"1s2 2s2 2p6 3s2 3p6 4s1 3d5"],[29,29,"1s2 2s2 2p6 3s2 3p6 4s1 3d10"],
  ])("generates supported ground states for Z=%i", (protons,electrons,expected) => {
    const result = groundStateOrbitals(protons,electrons);
    expect(result.status).toBe("supported");
    expect(fullConfiguration(result.orbitals)).toBe(expected);
  });

  it("removes transition-metal ion electrons from the outer shell first", () => {
    expect(fullConfiguration(groundStateOrbitals(26,24).orbitals)).toBe("1s2 2s2 2p6 3s2 3p6 3d6");
    expect(fullConfiguration(groundStateOrbitals(29,28).orbitals)).toBe("1s2 2s2 2p6 3s2 3p6 3d10");
    expect(nobleGasConfiguration(groundStateOrbitals(29,29).orbitals)).toBe("[Ar] 4s1 3d10");
  });

  it("returns unsupported rather than inventing unverified irregular configurations", () => {
    expect(groundStateOrbitals(42,42)).toMatchObject({status:"unsupported"});
  });

  it("validates Pauli, Hund, ground-state occupancy, and equivalent spin choices", () => {
    const nitrogen = groundStateOrbitals(7,7).orbitals;
    expect(validateOrbitals(nitrogen,{groundStateFor:{protons:7,electrons:7}}).status).toBe("valid");
    const reversed = nitrogen.map(item => item.subshell !== "2p" ? item : { ...item, orbitals:item.orbitals.map(orbital => orbital.map(() => "down" as const)) });
    expect(validateOrbitals(reversed,{groundStateFor:{protons:7,electrons:7}}).status).toBe("valid");
    const pauli: OrbitalOccupancy[] = [{subshell:"1s",orbitals:[["up","up"]]}];
    expect(validateOrbitals(pauli).issues.join(" ")).toContain("Pauli");
    const hund: OrbitalOccupancy[] = [{subshell:"2p",orbitals:[["up","down"],[],[]]}];
    expect(validateOrbitals(hund).issues.join(" ")).toContain("Hund");
  });

  it("treats explicitly empty subshells as absent during ground-state validation", () => {
    const oxygen = groundStateOrbitals(8,8).orbitals;
    const withEmptyHigherSubshell: OrbitalOccupancy[] = [...oxygen,{subshell:"3s",orbitals:[[]]}];
    expect(validateOrbitals(withEmptyHigherSubshell,{groundStateFor:{protons:8,electrons:8}}).status).toBe("valid");
  });

  it("preserves manual occupancy while synchronizing particle electron changes", () => {
    const carbon = groundStateOrbitals(6,6).orbitals;
    const added = adjustManualElectronCount(carbon,1);
    expect(orbitalElectronCount(added)).toBe(7);
    expect(fullConfiguration(adjustManualElectronCount(added,-1))).toBe(fullConfiguration(carbon));
  });

  it("only uses noble-gas shorthand when the core is actually complete", () => {
    const incompleteNeCore: OrbitalOccupancy[] = [
      {subshell:"1s",orbitals:[["up","down"]]},
      {subshell:"2s",orbitals:[["up","down"]]},
      {subshell:"2p",orbitals:[["up","down"],["up","down"],["up"]]},
      {subshell:"3s",orbitals:[["up","down"]]},
    ];
    expect(nobleGasConfiguration(incompleteNeCore)).toBe("[He] 2s2 2p5 3s2");
  });

  it("grades Pauli and Hund criteria independently", () => {
    const violatesHund: AtomicDocument = { ...createAtomicDocument(7,7,7),orbitals:[{subshell:"2p",orbitals:[["up","down"],["up"],[]]}],orbitalSource:"manual" };
    const grade = gradeAtomicDocument(violatesHund,{requirePauli:true,requireHund:true});
    expect(grade.criteria.find(item => item.id === "Pauli principle")?.correct).toBe(true);
    expect(grade.criteria.find(item => item.id === "Hund's rule")?.correct).toBe(false);
  });

  it("serializes valid documents while separating integrity from correctness", () => {
    const document = createAtomicDocument(8,8,8);
    expect(parseAtomicDocument(JSON.parse(JSON.stringify(document)))).toEqual(document);
    const scientificallyWrong = { ...document, orbitals:[{subshell:"1s" as const,orbitals:[["up" as const,"up" as const]]}],orbitalSource:"manual" as const };
    expect(parseAtomicDocument(scientificallyWrong)).toEqual(scientificallyWrong);
    expect(validateOrbitals(scientificallyWrong.orbitals).status).toBe("invalid");
    expect(() => parseAtomicDocument({ ...document, protons:-1 })).toThrow("Invalid atomic document");
  });

  it("grades configurable criteria with partial credit and ignores coordinates", () => {
    const response = createAtomicDocument(6,5,6);
    const grade = gradeAtomicDocument(response,{protons:6,neutrons:6,electrons:6,elementSymbol:"C",massNumber:12,charge:0,requireGroundState:true});
    expect(grade.correct).toBe(false);
    expect(grade.credit).toBeGreaterThan(0);
    expect(grade.criteria.find(item => item.id === "neutrons")?.correct).toBe(false);
    expect(orbitalElectronCount(response.orbitals)).toBe(6);
  });

  it("provides isotope presets that match neutron count and notation", () => {
    expect(elementIsotopes(0)).toEqual([]);
    const carbon = elementIsotopes(6);
    expect(carbon.map(item => item.label)).toEqual(["C-12", "C-13", "C-14"]);
    expect(carbon.map(item => item.neutrons)).toEqual([6, 7, 8]);
    const hydrogen = elementIsotopes(1);
    expect(hydrogen.map(item => item.label)).toEqual(["H-1", "H-2", "H-3"]);
  });

  it("removes mutating assistance from read-only and assessment modes", () => {
    expect(resolveAtomAssistance("readonly")).toMatchObject({allowExamples:false,allowPeriodicTable:false,allowImportExport:false});
    expect(resolveAtomAssistance("assessment")).toMatchObject({identifyElement:false,displayParticleCounts:false,showWarnings:false});
  });
});
