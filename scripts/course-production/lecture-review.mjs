// Editorial evidence is supplied by reviewers. This function never infers
// learning outcomes, factual accuracy, or approval from a passing build.
export const lectureWeights = Object.freeze({
  accuracy: 25, clarity: 20, visualCommunication: 15, sequencing: 15,
  demonstrations: 10, narration: 10, accessibility: 5,
});

export function evaluateLectureReview(review) {
  const problems = [];
  if (!review?.artifactId || !Number.isInteger(review?.revision) || review.revision < 1)
    problems.push("A pinned artifact revision is required.");
  let weighted = 0;
  let complete = true;
  for (const [dimension, weight] of Object.entries(lectureWeights)) {
    const entry = review?.dimensions?.[dimension];
    if (!entry || !Number.isInteger(entry.score) || entry.score < 0 || entry.score > 4 ||
        !Array.isArray(entry.evidence) || !entry.evidence.length ||
        entry.evidence.some(item => typeof item !== "string" || !item.trim())) {
      complete = false;
      problems.push(`${dimension} is unverified.`);
      continue;
    }
    weighted += weight * entry.score / 4;
    if (entry.score < 3) problems.push(`${dimension} is below the review threshold.`);
  }
  const hasEvidence = value => typeof value === "string" && value.trim().length > 0;
  if (!Array.isArray(review?.criticalFindings) || review.criticalFindings.some(finding => !finding || finding.resolved !== true || !hasEvidence(finding.evidence)))
    problems.push("Critical findings are missing or unresolved.");
  if (review?.assessmentAlignment?.status !== "verified" || !hasEvidence(review.assessmentAlignment.evidence))
    problems.push("Assessment alignment is unverified.");
  if (review?.reviewerKind !== "human" || review?.decision !== "approved" || !hasEvidence(review?.reviewer))
    problems.push("Human editorial approval is required.");
  return { weightedPercent: complete ? weighted : null, eligibleForPublicationReview: problems.length === 0, problems };
}
