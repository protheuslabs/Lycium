---
tool: percentage-calculator
name: "Percentage Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/percentage-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Percentage Calculator

## Purpose and users

Calculate a percentage of a value, percentage change, or the original value. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Omni Percentage](https://www.omnicalculator.com/math/percentage) — **competitive; reviewed 2026-12-27.** Relationship among base, part and percent; show known/unknown roles.
- [Math Is Fun Percentage](https://www.mathsisfun.com/percentage-calculator.html) — **workflow; reviewed 2026-12-27.** Before/after and change examples; show formula and distinguish reverse percentage from ordinary change.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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
- `apps/lycium-web/src/components/Utilities/mathUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): replaced the calculation-mode dropdown in `PercentageCalculatorUtility` with three live natural-language equation rows (`What is X% of Y?`, `Percentage change from A to B`, and `Part is X% of what original value?`) containing inline editable numerical inputs, per-row live answers, and active-row result readout. Verification: TypeScript and 14 `mathUtilityModel.test.ts` unit tests pass; Playwright assertion updated in `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Replace the calculation-mode dropdown with natural-language equations containing editable numerical fields.

## 2026-12-19 reliability pass

- [Calculator.net Percentage Calculator](https://www.calculator.net/percent-calculator.html) (competitive benchmark): separate natural-language templates prompt for operands before solving. Keep Lycium's live equations, but distinguish “not entered” from an explicit zero.
- [CalculatorSoup Percentage Change](https://www.calculatorsoup.com/calculators/algebra/percent-change-calculator.php) (workflow reference): labels old and new operands separately; preserve the baseline order and warn when the baseline is zero.
- Before: clearing the base returned 0, and a zero part at 0% produced the same message as an impossible nonzero part. Now: no answer for missing inputs; explicit zero remains valid where defined. Reverse calculation distinguishes no unique solution from no solution. Added model and standalone browser regressions. No dependency or upstream source adopted. Next: evaluate inline validation placement at narrow widths. Quality score unchanged.

## 2026-12-21 scoped reliability pass

Forward and reverse equations now avoid an unnecessary intermediate overflow when the actual result is in range, e.g. 100 percent of 1e307 or 1e307 at a 100 percent rate. Actual out-of-range results still fail validation.

Existing percentage workflow references retained; no formula or denominator change. Existing local models and UI primitives retained, no new dependencies or remote processing. This does not reassess maturity.
