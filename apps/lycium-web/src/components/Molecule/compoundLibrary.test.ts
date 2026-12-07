import { describe, expect, it } from "vitest";
import { parseFormula } from "../../chemistry-core";
import { connectedAtomIds } from "./moleculeModel";
import { moleculeWarnings } from "./moleculeChemistry";
import { CURATED_COMPOUNDS, resolveCompound, verifiedCompound } from "./compoundLibrary";

describe("verified compound library", () => {
  it("only returns structures for verified neutral chemical identities", () => {
    expect(verifiedCompound({ formula: "H2O", charge: 0 })?.name).toBe("Water");
    expect(verifiedCompound({ formula: "H2O", charge: 1 })).toBeNull();
    expect(verifiedCompound({ formula: "C2H6O", charge: 0 })).toBeNull();
    expect(verifiedCompound({ formula: "C3H8", charge: 0 })?.structure.atoms).toHaveLength(11);
    expect(verifiedCompound({ formula: "HCl", charge: 0 })?.name).toBe("Hydrogen chloride");
  });
});

describe("curated structure resolution", () => {
  it("validates and exposes stable structures for the requested common formulas", () => {
    const expected: Record<string, number> = { H2O: 3, CO2: 3, CH4: 5, NH3: 4, O2: 2, N2: 2, H2: 2, HCl: 2, H2O2: 4, C2H6: 8, C2H4: 6, C2H2: 4 };
    for (const [formula, atoms] of Object.entries(expected)) {
      const result = resolveCompound(formula);
      expect(result.status, formula).toBe("match");
      if (result.status === "match") {
        expect(result.compound.structure.atoms).toHaveLength(atoms);
        expect(result.compound.structureId).toMatch(/^lycium:/);
        expect(new Set(result.compound.structure.atoms.map(atom => atom.id)).size).toBe(atoms);
      }
    }
    for (const formula of ["NH4+", "H3O+"]) expect(resolveCompound(formula).status).toBe("match");
  });

  it("keeps every curated graph connected, compositionally exact, and charge-consistent", () => {
    for (const item of CURATED_COMPOUNDS) {
      const result = parseFormula(item.formula.replace(/[+-]$/, ""));
      const actual = new Map<string, number>();
      for (const atom of item.structure.atoms) actual.set(atom.element, (actual.get(atom.element) ?? 0) + 1);
      expect(actual, item.name).toEqual(result.counts);
      expect(item.structure.atoms.reduce((sum, atom) => sum + atom.formalCharge, 0), item.name).toBe(item.charge);
      expect(connectedAtomIds(item.structure, item.structure.atoms[0].id), item.name).toHaveLength(item.structure.atoms.length);
      const atomIds = new Set(item.structure.atoms.map(atom => atom.id));
      expect(new Set(item.structure.atoms.map(atom => atom.id)).size, item.name).toBe(item.structure.atoms.length);
      for (const edge of item.structure.bonds) {
        expect(atomIds.has(edge.source) && atomIds.has(edge.target), item.name).toBe(true);
        expect(edge.source, item.name).not.toBe(edge.target);
        expect([1, 2, 3], item.name).toContain(edge.order);
      }
      expect(moleculeWarnings(item.structure).filter(warning => warning.status === "inconsistent"), item.name).toEqual([]);
    }
    const expectedBonds: Record<string, number[]> = { H2: [1], O2: [2], N2: [3], H2O2: [1, 1, 1], C2H4: [1, 1, 1, 1, 2], C2H2: [1, 1, 3] };
    for (const [formula, orders] of Object.entries(expectedBonds)) {
      const result = resolveCompound(formula);
      expect(result.status, formula).toBe("match");
      if (result.status === "match") expect(result.compound.structure.bonds.map(edge => edge.order).sort()).toEqual([...orders].sort());
    }
  });

  it("normalizes subscripts, names, and superscript charge without guessing structures", () => {
    expect(resolveCompound(" H₂O ").status).toBe("match");
    expect(resolveCompound("water").status).toBe("match");
    expect(resolveCompound("Fe3+")).toMatchObject({ status: "invalid" });
    expect(resolveCompound("Fe^3+")).toMatchObject({ status: "unsupported", charge: 3 });
    expect(resolveCompound("C2H6O")).toMatchObject({ status: "ambiguous", alternatives: expect.arrayContaining([expect.objectContaining({ name: "Ethanol" }), expect.objectContaining({ name: "Dimethyl ether" })]) });
    expect(resolveCompound("CH3CH2OH")).toMatchObject({ status: "match", compound: { name: "Ethanol" } });
    expect(resolveCompound("C7H99").status).toBe("unsupported");
    expect(resolveCompound("H0O").status).toBe("invalid");
    expect(resolveCompound("H201")).toMatchObject({ status: "invalid", message: expect.stringContaining("200-atom limit") });
    expect(resolveCompound("H".repeat(129))).toMatchObject({ status: "invalid", message: expect.stringContaining("too long") });
  });

  it("returns a fresh editable document on each resolution and preserves legacy lookup behavior", () => {
    const first = resolveCompound("H2O"), second = resolveCompound("H2O");
    expect(first.status).toBe("match"); expect(second.status).toBe("match");
    if (first.status === "match" && second.status === "match") {
      expect(first.compound.structure).not.toBe(second.compound.structure);
      first.compound.structure.atoms[0].x = 999;
      expect(second.compound.structure.atoms[0].x).not.toBe(999);
    }
    expect(verifiedCompound({ formula: "C2H6O" })).toBeNull();
    expect(CURATED_COMPOUNDS.filter(item => item.formula === "C2H6O")).toHaveLength(2);
  });
});
