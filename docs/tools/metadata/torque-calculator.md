---
tool: torque-calculator
name: "Torque Calculator"
classification: utility
subject: "Engineering"
route: /utilities/torque-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Torque Calculator

## Purpose and users

Calculate torque from force, lever arm, and their included angle. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Omni Calculator Torque](https://www.omnicalculator.com/physics/torque) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Torque calculation uses force, lever arm and angle; benchmark explicit angle conventions and solvable inputs.
- [Pearson Torque Calculator](https://www.pearson.com/channels/calculators/torque-calculator) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Force, lever arm and net torque calculators support rotational reasoning; benchmark a clearly labeled worked equilibrium case.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether a worked example and explicit unit/idealization labels make the solve-for path verifiable; improve one weak point. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check derivation, unit conversions, edge cases, and clearly bounded idealizations.
- **Correctness constraints:** State units, idealizations, valid operating range, and safety-relevant assumptions; distinguish educational estimates from design approval.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added an interactive SVG torque diagram and synchronized `0–180°` angle slider in `TorqueUtility` displaying the pivot, lever arm `r`, force vector `F`, and included angle `θ`. Verification: TypeScript, 12 `EngineeringAdvancedUtilityModel.test.ts` unit tests, and LOC guard pass; Playwright assertion added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display the pivot, lever arm, force vector and included angle in an adjustable illustration.

## 2026-12-28 scoped correctness pass

At 180 degrees a residual sine of pi gave a nonzero torque. Parallel/antiparallel and zero-force/lever cases now give exact zero; range errors are explicit.

Existing references (Omni Torque and Pearson Torque) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.
