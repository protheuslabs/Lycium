---
tool: half-life-calculator
name: "Half-life Calculator"
classification: utility
subject: "Chemistry"
route: /utilities/half-life-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Half-life Calculator

## Purpose and users

Calculate exponential decay from initial quantity, time, and half-life. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.
- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Calculator.net Half-Life Calculator](https://www.calculator.net/half-life-calculator.html) (competitive, 2026-12-27): calculates decay variables in a single-purpose tool; make the solved quantity and input units explicit.
- [Pearson Half-Life Calculator](https://www.pearson.com/channels/calculators/half-life-calculator) (workflow, 2026-12-27): documents solving amount, decay constant, time or half-life with steps; display the governing equation and intermediate conversions.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether units, significant-figure behavior, and chemical-model assumptions are visible next to results; improve the least clear one if evidence supports it. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check formulas against independent reference cases, dimensional consistency, validation, and instructional clarity.
- **Correctness constraints:** State chemical model assumptions, units, significant figures, and applicable charge/stoichiometric constraints; do not imply a simplified model is experimental truth.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Plot the exponential decay curve and mark the calculated time and remaining quantity. When solving for remaining quantity, the current inputs place an explicit point on the curve; desktop/mobile browser checks passed.

## 2026-12-28 scoped correctness pass

Infinite half-life input produced a plausible unchanged amount. Reject nonfinite known values before performing decay calculations.

Existing references (Calculator.net and Pearson Half-Life Calculator) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.


## 2027-01-01 scoped workflow correction

The three-half-life graph clamped later elapsed-time points to its edge and inverse solves omitted or failed to show the point. Generate a complete profile from each valid solve, extend the actual graph domain beyond late values, label its horizontal range, and use the actual solved time and quantity for the marker. Existing reference coverage is sufficient: Calculator.net and Pearson decay workflows; retained prior documentation-based evidence. No new dependency, copied implementation, source or data adoption. Quality dimensions: functional completeness and reliability, with interaction clarity where applicable. All three focused chemistry/engineering suites pass (46 model tests combined). Desktop/mobile standalone behavioral regression added in `jan1-chem-engineer.spec.ts`; combined browser and deployment verification pending. No score or maturity promotion. Next: Review graph labels at extreme decay ranges.
