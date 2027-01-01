---
tool: dilution
name: "Dilution Calculator"
classification: utility
subject: "Chemistry"
route: /utilities/dilution
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Dilution Calculator

## Purpose and users

Solve concentration and volume relationships with C₁V₁ = C₂V₂. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [ChemCollective virtual lab](https://chemcollective.org/activities/info/107) (competitive/workflow; first-party page reviewed 2026-12-27, not executed). Learners solve stock concentration and water volumes then prepare a solution; compare explicit target volume and concentration assumptions, plus worked unit conversion.

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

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
- `apps/lycium-web/src/components/Utilities/chemistryUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a simple visual comparison of initial solution, added solvent and final solution volume. The calculated volume case visualizes the solved initial/final mixture volumes and derives the added-solvent remainder; the comparison is omitted when volumes cannot be represented as nonnegative solvent addition. Verified on desktop/mobile.

## 2026-12-23 scoped improvement

[Sigma-Aldrich solution dilution calculator](https://www.sigmaaldrich.com/MW/en/support/calculators-and-apps/solution-dilution-calculator) reviewed as workflow reference for stock/desired solution concentration and final volume. Whitespace-only cells are now unknown (like blank cells); reject zero final volume and nonfinite outcomes instead of rendering a misleading mixture. Retains explicit one-unknown workflow, existing formula and local diagram. Next: verify volume unit selectors.

Verification: exact refreshed production build/typecheck succeeded, 68 targeted model tests and 30 desktop/mobile browser cases across this and the carried-over batch passed, including dark Quick Tools for selected flows. No maturity or quality score change. Hosted CI and production deployment/behavior verification remain pending.


## 2027-01-01 scoped workflow correction

Initial and final volume were both fixed to L; users could not directly solve lab quantities in mixed mL/L. Both volume fields now have independent unit selectors; solve in L, convert the result to the selected unit, and display all diagram quantities in the same final-volume unit. Explicit unit is also included in copied answers. Existing reference coverage is sufficient: ChemCollective lab and Sigma-Aldrich dilution workflow; retained prior documentation-based evidence. No new dependency, copied implementation, source or data adoption. Quality dimensions: functional completeness and reliability, with interaction clarity where applicable. All three focused chemistry/engineering suites pass (46 model tests combined). Desktop/mobile standalone behavioral regression added in `jan1-chem-engineer.spec.ts`; combined browser and deployment verification pending. No score or maturity promotion. Next: Review concentration unit options without changing the one-unknown assumption.
