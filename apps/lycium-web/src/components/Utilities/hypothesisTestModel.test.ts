import { describe, expect, it } from "vitest";
import { normalCdf, runHypothesisTest, studentTCdf } from "./hypothesisTestModel";

describe("hypothesis test model", () => {
  it("computes normal and t distributions accurately", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.959964)).toBeCloseTo(0.975, 5);
    expect(studentTCdf(0, 10)).toBeCloseTo(0.5, 6);
    expect(studentTCdf(2.228139, 10)).toBeCloseTo(0.975, 5);
  });

  it("evaluates one-sample t-test and rejects H0 when outside critical region", () => {
    const res = runHypothesisTest({
      kind: "one-sample-t",
      tail: "two-sided",
      alpha: 0.05,
      sampleMean: 108,
      nullMean: 100,
      sampleSd: 10,
      sampleSize: 25,
    });
    expect(res.statisticLabel).toBe("t");
    expect(res.statistic).toBeCloseTo(4, 6);
    expect(res.df).toBe(24);
    expect(res.pValue).toBeLessThan(0.001);
    expect(res.rejectNull).toBe(true);
    expect(res.confidenceInterval?.low).toBeCloseTo(103.872, 2);
  });

  it("evaluates one-proportion z-test and chi-square goodness of fit", () => {
    const prop = runHypothesisTest({
      kind: "proportion-z",
      tail: "greater",
      alpha: 0.05,
      successes: 62,
      trials: 100,
      nullProportion: 0.5,
    });
    expect(prop.statistic).toBeCloseTo(2.4, 5);
    expect(prop.rejectNull).toBe(true);

    const chi = runHypothesisTest({
      kind: "chi-square-gof",
      tail: "greater",
      alpha: 0.05,
      observedCounts: [26, 24, 25, 25],
      expectedCounts: [25, 25, 25, 25],
    });
    expect(chi.statistic).toBeCloseTo(0.08, 6);
    expect(chi.rejectNull).toBe(false);
    expect(chi.pValue).toBeGreaterThan(0.9);
  });
});
