import { describe, expect, it } from "vitest";
import { normalizeEducationalText } from "./educationalTextNormalization";

describe("educational text normalization (SVC-01C)", () => {
  it("normalizes chemical formulas, ions, and temperatures", () => {
    expect(normalizeEducationalText("H₂SO₄")).toBe("H two S O four");
    expect(normalizeEducationalText("Na⁺")).toBe("N A positive");
    expect(normalizeEducationalText("25 °C")).toBe("twenty-five degrees Celsius");
  });

  it("normalizes algebraic powers, scientific notation, and integrals", () => {
    expect(normalizeEducationalText("x² + y² = z²")).toBe("x squared plus y squared equals z squared");
    expect(normalizeEducationalText("6.022 × 10²³")).toBe("six point zero two two times ten to the twenty-third power");
    expect(normalizeEducationalText("∫₀¹ x dx")).toBe("the integral from zero to one of x, d x");
  });
});
