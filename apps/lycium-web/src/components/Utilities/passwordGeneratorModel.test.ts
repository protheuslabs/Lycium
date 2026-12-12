import { describe, expect, it } from "vitest";
import {
  buildCharacterPool,
  DEFAULT_PASSWORD_OPTIONS,
  estimateEntropyBits,
  generateSecret,
  strengthLabel,
} from "./passwordGeneratorModel";

describe("passwordGeneratorModel", () => {
  it("generates passwords of requested length and excludes ambiguous characters", () => {
    const pw = generateSecret({
      ...DEFAULT_PASSWORD_OPTIONS,
      length: 24,
      excludeAmbiguous: true,
    });
    expect(pw).toHaveLength(24);
    expect(/[0O1lI]/.test(pw)).toBe(false);
  });

  it("throws when no character set is selected", () => {
    expect(() =>
      generateSecret({
        ...DEFAULT_PASSWORD_OPTIONS,
        uppercase: false,
        lowercase: false,
        numbers: false,
        symbols: false,
      }),
    ).toThrow();
  });

  it("generates passphrases and numeric PINs", () => {
    const phrase = generateSecret({ ...DEFAULT_PASSWORD_OPTIONS, mode: "passphrase", length: 4, separator: "-" });
    expect(phrase.split("-")).toHaveLength(4);

    const pin = generateSecret({ ...DEFAULT_PASSWORD_OPTIONS, mode: "pin", length: 6 });
    expect(pin).toMatch(/^\d{6}$/);
  });

  it("computes entropy and strength labels accurately", () => {
    const bits = estimateEntropyBits(DEFAULT_PASSWORD_OPTIONS);
    expect(bits).toBeGreaterThanOrEqual(120);
    expect(strengthLabel(bits).label).toBe("Very strong");
    expect(buildCharacterPool({ ...DEFAULT_PASSWORD_OPTIONS, uppercase: false, lowercase: false, numbers: false, symbols: false })).toBe("");
  });
});
