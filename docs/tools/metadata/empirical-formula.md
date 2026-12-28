---
tool: empirical-formula
name: "Empirical Formula Calculator"
classification: utility
subject: "Chemistry"
route: /utilities/empirical-formula
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Empirical Formula Calculator

## Purpose and users

Determine a simplest whole-number formula from elemental composition. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.

- [WebQC Empirical and Molecular Formula Calculator](https://www.webqc.org/empirical_and_molecular_formula_calculator.php) (competitive, 2026-12-27): accepts masses or percentages and optional molar mass; expose the mole-ratio normalization before optional molecular formula expansion.
- [Pearson Empirical Formula Calculator](https://www.pearson.com/channels/calculators/empirical-formula-calculator) (workflow, 2026-12-27): shows mole ratios and calculation table, including fractional ratio multipliers; make rounding thresholds and ratios visibly auditable.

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
- `apps/lycium-web/src/components/Utilities/chemistryReferenceUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added `calculateEmpiricalFormulaSteps` in `chemistryReferenceUtilityModel.ts` and a structured conversion table in `EmpiricalFormulaUtility` showing each element's entered mass/percentage, atomic weight, calculated moles, mole ratio, integer multiplier (when > 1), and whole-number counts. Verification: TypeScript and 10 chemistry reference model unit tests pass; Playwright assertion added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Present the mass-to-moles, mole-ratio and whole-number conversion steps in a readable table.

## 2026-12-28 scoped correctness pass

Case-insensitive element and name lookup gave a malformed formula (h2oxygen); output now uses canonical H2O and rejects duplicate aliases such as H and hydrogen.

Existing references (WebQC and Pearson formula workflows) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.
