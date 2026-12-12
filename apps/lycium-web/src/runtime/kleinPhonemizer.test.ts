import { describe, expect, it } from "vitest";
import { normalizeTextForKlein, phonemizeForKlein } from "./kleinPhonemizer";

describe("klein phonemizer frontend", () => {
  it("normalizes STEM notation, abbreviations, and numbers", () => {
    expect(normalizeTextForKlein("Dr. Chen measured 25% H2O at 20°C.")).toBe(
      "Doctor Chen measured twenty-five percent H two O at twenty degrees Celsius.",
    );
    expect(normalizeTextForKlein("e.g. a + b = 12")).toBe("for example a plus b equals 12");
  });

  it("produces bounded BigInt64Array token IDs with BOS and EOS", () => {
    const res = phonemizeForKlein("Hello world");
    expect(res.phonemes.length).toBeGreaterThan(0);
    expect(res.inputIds[0]).toBe(1n);
    expect(res.inputIds[res.inputIds.length - 1]).toBe(2n);
  });
});
