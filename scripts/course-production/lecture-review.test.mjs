import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateLectureReview, lectureWeights } from "./lecture-review.mjs";

const complete = () => ({
  artifactId: "lecture", revision: 3, reviewer: "editor", reviewerKind: "human", decision: "approved",
  dimensions: Object.fromEntries(Object.keys(lectureWeights).map(key => [key, { score: 3, evidence: ["Scene 2, reviewed explanation"] }])),
  criticalFindings: [], assessmentAlignment: { status: "verified", evidence: "Question 1 maps to scene 2" },
});
test("requires evidence and human approval", () => {
  assert.equal(evaluateLectureReview(complete()).weightedPercent, 75);
  assert.equal(evaluateLectureReview(complete()).eligibleForPublicationReview, true);
  const review = complete();
  review.reviewerKind = "agent";
  review.dimensions.narration = { score: null, evidence: [] };
  assert.equal(evaluateLectureReview(review).weightedPercent, null);
  assert.equal(evaluateLectureReview(review).eligibleForPublicationReview, false);
});
test("critical findings and low dimensions block eligibility", () => {
  const review = complete();
  review.criticalFindings = [{ evidence: "Scene 3 calculation", resolved: false }];
  review.dimensions.accuracy.score = 2;
  assert.equal(evaluateLectureReview(review).eligibleForPublicationReview, false);
  assert.equal(evaluateLectureReview(review).problems.length, 2);
});
