import { describe, expect, it } from "vitest";
import candidateBatch from "../../../../../assessment-bank/candidates/math-procedural-families-v1.json";
import candidateBatchV2 from "../../../../../assessment-bank/candidates/math-procedural-families-v2.json";
import candidateBatchV3 from "../../../../../assessment-bank/candidates/math-procedural-families-v3.json";
import { compileProblemType } from "./problemAuthoring";
import { generateConversionProblem } from "./conversionRuntime";

type Values = Record<string, number | string>;
const independentlySolve: Record<string, (values: Values) => number> = {
  "sat-linear-model-evaluate": values => n(values, "rate") * n(values, "hours") + n(values, "base"),
  "sat-solve-linear-equation": values => (n(values, "rightSide") - n(values, "constant")) / n(values, "coefficient"),
  "sat-percent-discount": values => n(values, "price") * (100 - n(values, "discount")) / 100,
  "sat-unit-rate-distance": values => n(values, "distance") / n(values, "hours"),
  "sat-arithmetic-mean": values => (n(values, "a") + n(values, "b") + n(values, "c") + n(values, "d")) / 4,
  "sat-rectangle-area": values => n(values, "width") * n(values, "height"),
  "sat-slope-from-points": values => n(values, "rise") / n(values, "run"),
  "act-system-cost-model": values => (n(values, "total") - n(values, "fixedFee")) / n(values, "unitCost"),
  "act-right-triangle-hypotenuse": values => Math.sqrt(n(values, "legA") ** 2 + n(values, "legB") ** 2),
  "act-range-of-data": values => n(values, "maximum") - n(values, "minimum"),
  "act-probability-single-draw": values => n(values, "favorable") / (n(values, "favorable") + n(values, "unfavorable")),
  "sat-scale-recipe-servings": values => n(values, "baseCups") * n(values, "desiredServings") / n(values, "baseServings"),
  "sat-exponential-growth": values => n(values, "initial") * n(values, "growthFactor") ** n(values, "periods"),
  "sat-circle-area": values => Math.PI * n(values, "radius") ** 2,
  "sat-volume-rectangular-prism": values => n(values, "length") * n(values, "width") * n(values, "height"),
  "sat-missing-data-value-from-mean": values => 4 * n(values, "mean") - n(values, "a") - n(values, "b") - n(values, "c"),
  "sat-intersection-linear-functions": values => (n(values, "interceptTwo") - n(values, "interceptOne")) / (n(values, "slopeOne") - n(values, "slopeTwo")),
  "sat-percent-increase-new-value": values => n(values, "startingValue") * (1 + n(values, "increasePercent") / 100),
  "act-triangle-area": values => n(values, "base") * n(values, "height") / 2,
  "act-cylinder-volume": values => Math.PI * n(values, "radius") ** 2 * n(values, "height"),
  "act-missing-pythagorean-leg": values => Math.sqrt(n(values, "hypotenuse") ** 2 - n(values, "leg") ** 2),
  "act-consecutive-integers-sum": values => n(values, "sum") / 3,
  "sat-absolute-value-distance": values => n(values, "center") + n(values, "radius"),
  "sat-travel-time-from-rate": values => n(values, "distance") / n(values, "speed"),
  "sat-compound-interest-balance": values => n(values, "principal") * (1 + n(values, "annualRatePercent") / 100) ** n(values, "years"),
  "sat-rectangular-prism-surface-area": values => 2 * (n(values, "length") * n(values, "width") + n(values, "length") * n(values, "height") + n(values, "width") * n(values, "height")),
  "sat-cone-volume": values => Math.PI * n(values, "radius") ** 2 * n(values, "height") / 3,
  "sat-weighted-course-average": values => (n(values, "firstScore") * n(values, "firstCredits") + n(values, "secondScore") * n(values, "secondCredits")) / (n(values, "firstCredits") + n(values, "secondCredits")),
  "act-complement-probability": values => n(values, "otherCount") / (n(values, "targetCount") + n(values, "otherCount")),
  "act-combined-work-rate": values => 1 / (1 / n(values, "firstHours") + 1 / n(values, "secondHours")),
  "act-smaller-quadratic-root": values => Math.min(n(values, "smallerRoot"), n(values, "largerRoot")),
  "act-weighted-test-average": values => (n(values, "quizAverage") * n(values, "quizCount") + n(values, "examScore") * n(values, "examWeight")) / (n(values, "quizCount") + n(values, "examWeight")),
  "act-supplementary-angle": values => 180 - n(values, "angle"),
  "act-coordinate-distance": values => Math.sqrt((n(values, "x2") - n(values, "x1")) ** 2 + (n(values, "y2") - n(values, "y1")) ** 2),
  "sat-quadratic-vertex-x": values => -n(values, "b") / (2 * n(values, "a")),
  "sat-circle-circumference-diameter": values => Math.PI * n(values, "diameter"),
  "sat-linear-system-x-coordinate": values => (n(values, "sumTwo") - n(values, "sumOne")) / (n(values, "multiple") - 1),
  "sat-interquartile-range": values => n(values, "q3") - n(values, "q1"),
  "sat-percent-change-between-values": values => 100 * (n(values, "newValue") - n(values, "original")) / n(values, "original"),
  "act-trapezoid-area": values => (n(values, "baseOne") + n(values, "baseTwo")) * n(values, "height") / 2,
  "act-triangle-third-interior-angle": values => 180 - n(values, "angleOne") - n(values, "angleTwo"),
  "act-simple-interest-earned": values => n(values, "principal") * n(values, "annualRate") * n(values, "years") / 100,
  "act-median-five-ordered-values": values => n(values, "first") + n(values, "gapOne") + n(values, "gapTwo"),
  "act-arithmetic-sequence-term": values => n(values, "firstTerm") + (n(values, "termNumber") - 1) * n(values, "difference"),
  "sat-evaluate-linear-function": values => n(values, "slope") * n(values, "input") + n(values, "intercept"),
  "sat-percent-tax-total": values => n(values, "price") * (100 + n(values, "taxRate")) / 100,
  "sat-proportion-fourth-term": values => n(values, "second") * n(values, "third") / n(values, "first"),
  "sat-rectangle-perimeter": values => 2 * (n(values, "length") + n(values, "width")),
  "sat-combined-trip-average-speed": values => (n(values, "firstDistance") + n(values, "secondDistance")) / (n(values, "firstHours") + n(values, "secondHours")),
  "sat-arithmetic-sequence-partial-sum": values => n(values, "termCount") * (2 * n(values, "firstTerm") + (n(values, "termCount") - 1) * n(values, "commonDifference")) / 2,
  "act-midpoint-x-coordinate": values => (n(values, "xOne") + n(values, "xTwo")) / 2,
  "act-rhombus-area": values => n(values, "diagonalOne") * n(values, "diagonalTwo") / 2,
  "act-parallelogram-perimeter": values => 2 * (n(values, "sideOne") + n(values, "sideTwo")),
  "act-circle-sector-arc-length": values => n(values, "angle") * 2 * Math.PI * n(values, "radius") / 360,
  "act-probability-two-favorable-draws": values => n(values, "favorable") * (n(values, "favorable") - 1) / ((n(values, "favorable") + n(values, "other")) * (n(values, "favorable") + n(values, "other") - 1)),
  "act-average-speed-two-leg-journey": values => 60 * (n(values, "firstMiles") + n(values, "secondMiles")) / (n(values, "firstMinutes") + n(values, "secondMinutes")),
  "sat-area-parallelogram": values => n(values, "base") * n(values, "height"),
  "sat-mean-after-added-score": values => (n(values, "count") * n(values, "mean") + n(values, "newScore")) / (n(values, "count") + 1),
  "sat-kilometers-to-meters": values => n(values, "kilometers") * 1000,
  "sat-sequential-discount-and-tax": values => n(values, "price") * (100 - n(values, "discount")) * (100 + n(values, "taxRate")) / 10000,
  "sat-survey-response-percent": values => n(values, "positiveResponses") * 100 / n(values, "validResponses"),
  "sat-independent-event-probability": values => n(values, "eventAFavorable") / n(values, "eventATotal") * n(values, "eventBFavorable") / n(values, "eventBTotal"),
  "sat-two-line-system-y-coordinate": values => n(values, "slopeOne") * (n(values, "interceptTwo") - n(values, "interceptOne")) / (n(values, "slopeOne") - n(values, "slopeTwo")) + n(values, "interceptOne"),
  "sat-distribute-and-evaluate-linear-terms": values => n(values, "coefficientOne") * n(values, "input") + n(values, "coefficientTwo") * n(values, "input") + n(values, "constant"),
  "act-regular-polygon-interior-angle": values => (n(values, "sideCount") - 2) * 180 / n(values, "sideCount"),
  "act-median-four-ordered-values": values => n(values, "first") + n(values, "gapOne") + n(values, "gapTwo") / 2,
  "act-sum-consecutive-integers": values => n(values, "termCount") * (2 * n(values, "firstInteger") + n(values, "termCount") - 1) / 2,
  "act-sector-area": values => n(values, "angle") * Math.PI * n(values, "radius") ** 2 / 360,
  "act-density-from-mass-and-volume": values => n(values, "mass") / n(values, "volume"),
  "act-average-of-consecutive-data": values => (n(values, "count") * n(values, "mean") - n(values, "oldValue") + n(values, "newValue")) / n(values, "count"),
  "act-markup-price": values => n(values, "cost") * (100 + n(values, "markup")) / 100,
  "act-concentration-change-rate": values => n(values, "change") / n(values, "minutes"),
  "act-area-after-scale-factor": values => n(values, "originalArea") * n(values, "scaleFactor") ** 2,
  "act-solve-linear-equation-from-sum": values => (n(values, "rightSide") - n(values, "constant")) / n(values, "coefficient"),
  "act-two-stage-unit-price": values => n(values, "totalCost") / n(values, "itemCount"),
  "act-mean-after-adding-group": values => (n(values, "countA") * n(values, "meanA") + n(values, "countB") * n(values, "meanB")) / (n(values, "countA") + n(values, "countB")),
};
function n(values: Values, key: string) { return Number(values[key]); }

describe("assessment procedural family candidates", () => {
  it("generates and independently checks 10,000+ deterministic SAT/ACT instances", () => {
    const ids = new Set<string>();
    let validatedInstances = 0;
    for (const definition of [...candidateBatch.families, ...candidateBatchV2.families, ...candidateBatchV3.families]) {
      expect(ids.has(definition.id)).toBe(false);
      ids.add(definition.id);
      expect(definition.assessment.framework).toMatch(/^(SAT|ACT)$/);
      expect(definition.reviewStatus).toBe("generated");
      const reference = independentlySolve[definition.id];
      expect(reference, `Independent answer check missing for ${definition.id}`).toBeTypeOf("function");
      let family: ReturnType<typeof compileProblemType>;
      try { family = compileProblemType(definition); }
      catch (error) { throw new Error(`${definition.id}: ${error instanceof Error ? error.message : String(error)}`); }
      for (let seed = 0; seed < candidateBatch.qaInstancesPerFamily; seed += 1) {
        const instance = generateConversionProblem(family, seed);
        expect(generateConversionProblem(family, seed)).toEqual(instance);
        expect(instance.prompt).not.toMatch(/\{[^}]+\}/);
        expect(instance.interactions).toHaveLength(1);
        const answer = instance.interactions[0]!;
        expect(answer.type).toBe("numeric");
        if (answer.type !== "numeric") throw new Error(`${definition.id} must compile to one numeric response.`);
        const expected = reference(instance.values);
        expect(Number.isFinite(answer.expected)).toBe(true);
        expect(Math.abs(answer.expected - expected)).toBeLessThanOrEqual(Math.max(1e-9, Math.abs(expected) * 1e-10));
        validatedInstances += 1;
      }
    }
    expect(ids.size).toBe(candidateBatch.families.length + candidateBatchV2.families.length + candidateBatchV3.families.length);
    expect(validatedInstances).toBe(candidateBatch.families.length * candidateBatch.qaInstancesPerFamily + candidateBatchV2.families.length * candidateBatchV2.qaInstancesPerFamily + candidateBatchV3.families.length * candidateBatchV3.qaInstancesPerFamily);
    expect(validatedInstances).toBeGreaterThanOrEqual(10_000);
  }, 30_000);
});
