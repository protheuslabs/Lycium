import { describe, expect, it } from "vitest";
import {
  buildCharacterPool,
  DEFAULT_PASSWORD_OPTIONS,
  estimateEntropyBits,
  generateSecret,
  generateSecretBatch,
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

  it("requires every selected character set when enabled and adjusts its entropy estimate", () => {
    const opts = { ...DEFAULT_PASSWORD_OPTIONS, length: 4, requireEachSet: true };
    const secret = generateSecret(opts);
    expect(/[A-Z]/.test(secret)).toBe(true);
    expect(/[a-z]/.test(secret)).toBe(true);
    expect(/\d/.test(secret)).toBe(true);
    expect(Array.from("!@#$%^&*()-_=+[]{};:,.<>?").some(char => secret.includes(char))).toBe(true);
    expect(estimateEntropyBits(opts)).toBeLessThan(estimateEntropyBits({ ...opts, requireEachSet: false }));
  });

  it("honors a custom excluded-character list", () => {
    const secret = generateSecret({ ...DEFAULT_PASSWORD_OPTIONS, length: 32, excludeCharacters: "abcXYZ9", requireEachSet: false });
    expect(secret).not.toMatch(/[abcXYZ9]/);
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

  it("generates a requested secure batch and bounds its size", () => {
    const batch = generateSecretBatch({ ...DEFAULT_PASSWORD_OPTIONS, length: 16 }, 8);
    expect(batch).toHaveLength(8);
    expect(batch.every((secret) => secret.length === 16)).toBe(true);
    expect(new Set(batch).size).toBeGreaterThan(1);
    expect(() => generateSecretBatch(DEFAULT_PASSWORD_OPTIONS, 21)).toThrow("Choose between 1 and 20 secrets.");
  });
});
