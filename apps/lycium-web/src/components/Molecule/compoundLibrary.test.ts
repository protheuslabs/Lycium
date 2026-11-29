import { describe, expect, it } from "vitest";
import { verifiedCompound } from "./compoundLibrary";

describe("verified compound library", () => {
  it("only returns structures for verified neutral chemical identities", () => {
    expect(verifiedCompound({ formula: "H2O", charge: 0 })?.name).toBe("Water");
    expect(verifiedCompound({ formula: "H2O", charge: 1 })).toBeNull();
    expect(verifiedCompound({ formula: "C2H6O", charge: 0 })).toBeNull();
    expect(verifiedCompound({ formula: "C3H8", charge: 0 })?.structure.atoms).toHaveLength(11);
    expect(verifiedCompound({ formula: "HCl", charge: 0 })?.name).toBe("Hydrogen chloride");
  });
});
