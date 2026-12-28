import { describe, expect, it } from "vitest";
import { analyzeLinearData } from "./DataUtilityModel";
describe("Pearson numerical range", () => {
  it.each([1e100, 1e-100])("keeps a perfect correlation at magnitude %s", magnitude => {
    const data = [[-magnitude,-magnitude],[0,0],[magnitude,magnitude]];
    const fit = analyzeLinearData("x,y\n"+data.map(row=>row.join(",")).join("\n"));
    expect(fit.correlation).toBeCloseTo(1,12);
    expect(fit.rSquared).toBeCloseTo(1,12);
  });
});
