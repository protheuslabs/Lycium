---
tool: ph-calculator
name: "pH Calculator"
classification: utility
subject: "Chemistry"
route: /utilities/ph-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# pH Calculator

## Purpose and users

Relate pH, pOH, and hydrogen or hydroxide ion concentrations. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Omni pH](https://www.omnicalculator.com/chemistry/ph) — **competitive; reviewed 2026-12-27.** Ionization constant inputs for acid scenarios; clarify which model and inputs apply.
- [ChemicalAid pH calculator](https://www.chemicalaid.com/tools/phcalculator.php?hl=en) — **competitive; reviewed 2026-12-27.** Solution pH workflow; keep concentration units and model assumptions explicit.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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
- `apps/lycium-web/src/components/Utilities/chemistryReferenceUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added `solvePHProfile` in `chemistryReferenceUtilityModel.ts` and an accessible horizontal 0–14 pH scale indicator in `PHUtility` showing Acidic/Neutral/Basic classification, clamped indicator marker, out-of-range note when pH < 0 or > 14, and explicit 25 °C ($K_w = 1.0 \times 10^{-14}$) temperature assumptions. Verification: TypeScript and 10 chemistry reference model unit tests pass; Playwright assertion added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a horizontal pH scale with an indicator for the calculated value and temperature-related assumptions.

## 2026-12-28 scoped correctness pass

Entering a value into the selected solve-for field without any independent known value returned the entered value as a calculation. Require that selected unknown to remain blank.

Existing references (Omni pH and ChemicalAid) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.
