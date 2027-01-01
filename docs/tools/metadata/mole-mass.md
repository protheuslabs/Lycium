---
tool: mole-mass
name: "Mole and Mass Converter"
classification: utility
subject: "Chemistry"
route: /utilities/mole-mass
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Mole and Mass Converter

## Purpose and users

Convert between compound mass, amount, and particle count. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.
- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Omni Mole Calculator](https://www.omnicalculator.com/chemistry/mole) — competitive; Exposes mass, molecular weight, moles and particle count; distinguish amount from particle count and preserve unit conversion.
- [MilliporeSigma mass molarity calculator](https://www.sigmaaldrich.com/US/en/support/calculators-and-apps/mass-molarity-calculator) — adjacent workflow; Documents formula-weight and mass calculations; preserve visible molar-mass assumption when transferring results into concentration calculations.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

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

2026-12-08: Added a dimensional-analysis chain that shows the mass-to-moles conversion factor with canceled units, followed by the Avogadro particle conversion. Verified 18.015 g H2O resolves to 1.0000 mol and 6.0221e+23 particles; focused chemistry model tests, TypeScript, and desktop/mobile rendered review passed with no mobile horizontal overflow. Remaining limit: displayed precision follows the existing converter output policy.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display the calculation as a dimensional-analysis conversion chain with canceled units.

## 2026-12-23 scoped improvement

Reproduced empty amount giving zero result; now requires explicit amount, permits zero, and invalid prefilled formula no longer crashes initial render. Rejects unrepresentable mass/particle conversions rather than Infinity. Existing shared element data and NIST constants retained; [Thermo Fisher DailyCalcs](https://www.thermofisher.com/us/en/home/life-science/lab-data-management-analysis-software/lab-apps/dailycalcs-science-calculator-app.html) reference for clear formula-to-amount workflow. No new dependencies; no result copying for invalid value.

Verification: exact refreshed production build/typecheck succeeded, 68 targeted model tests and 30 desktop/mobile browser cases across this and the carried-over batch passed, including dark Quick Tools for selected flows. No maturity or quality score change. Hosted CI and production deployment/behavior verification remain pending.


## 2027-01-01 scoped workflow correction

Pasting a formula such as Ca(OH)₂ from formatted chemistry content failed even though Molar Mass accepted it; normalized subscripts through the existing utility parser (also used by mass-mode Molarity), kept scientific inputs local, and supplied a text keyboard for formula entry. Model regression first failed on the previous parser. Existing reference coverage is sufficient: Omni Mole Calculator and NIST constants (existing references); retained prior documentation-based evidence. No new dependency, copied implementation, source or data adoption. Quality dimensions: functional completeness and reliability, with interaction clarity where applicable. All three focused chemistry/engineering suites pass (46 model tests combined). Desktop/mobile standalone behavioral regression added in `jan1-chem-engineer.spec.ts`; combined browser and deployment verification pending. No score or maturity promotion. Next: Review explicit mass/particle precision labels.
