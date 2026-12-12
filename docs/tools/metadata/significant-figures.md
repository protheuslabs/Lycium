---
tool: significant-figures
name: "Significant Figures Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/significant-figures
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Significant Figures Calculator

## Purpose and users

Count, round, and calculate with significant-figure precision rules. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

After inspecting actual input and result flows, test whether a compact domain/range explanation or worked example would prevent common misinterpretations. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check boundary cases, keyboard entry, readable notation, and whether an explanation helps validate results.
- **Correctness constraints:** Document domain restrictions, precision/rounding, and treatment of undefined or ill-conditioned inputs.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/src/components/Practice/interactionValidation.test.ts`
- `apps/lycium-web/src/components/Practice/problemAuthoring.test.ts`
- `apps/lycium-web/src/components/Utilities/mathUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added `analyzeSignificantFigures` in `mathUtilityModel.ts` and a color-coded digit breakdown in `SignificantFiguresUtility` distinguishing significant digits, leading placeholder zeros, and ambiguous trailing zeros in whole numbers without a decimal point, paired with a legend and disambiguation guidance (`1200.` or `1.20e3`). Verification: TypeScript and 14 `mathUtilityModel.test.ts` unit tests pass; Playwright assertions added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Color-code significant and nonsignificant digits, clearly explaining ambiguous trailing zeros.
