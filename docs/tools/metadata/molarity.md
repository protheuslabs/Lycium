---
tool: molarity
name: "Molarity Calculator"
classification: utility
subject: "Chemistry"
route: /utilities/molarity
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Molarity Calculator

## Purpose and users

Calculate solution concentration from solute amount and volume. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Omni Molarity Calculator](https://www.omnicalculator.com/chemistry/molarity) — competitive; Allows mass/volume/molar-mass conversion; clarify units and support a known unknown.
- [MilliporeSigma mass molarity calculator](https://www.sigmaaldrich.com/US/en/support/calculators-and-apps/mass-molarity-calculator) — competitive/workflow; Documents unit-specific inputs and mass result; show formula weight, desired volume and concentration distinctly.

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
- `apps/lycium-web/e2e/library-workspace.spec.ts`
- `apps/lycium-web/src/components/Utilities/chemistryUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08: Added direct molarity calculation from solute mass and chemical formula by reusing shared molar-mass data; existing amount-in-moles mode remains available. Verified 29.22 g NaCl in 1 L produces 0.50000 mol/L; model tests, TypeScript, and rendered route review passed. Remaining limit: formula support follows the shared chemistry parser.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Support direct mass-based concentration calculation using a chemical formula and the existing molar mass engine.

## 2026-12-23 scoped improvement

[Calculator.net molarity](https://www.calculator.net/molarity-calculator.html) and [DailyCalcs](https://www.thermofisher.com/us/en/home/life-science/lab-data-management-analysis-software/lab-apps/dailycalcs-science-calculator-app.html) reviewed Dec 23 as workflow/competitive references for separate mass/mole input and concentration. Empty solute fields no longer mean zero; zero remains valid. Reject overflowing concentration rather than showing Infinity; local shared chemistry calculation retained. Next: reciprocal solve modes.

Verification: exact refreshed production build/typecheck succeeded, 68 targeted model tests and 30 desktop/mobile browser cases across this and the carried-over batch passed, including dark Quick Tools for selected flows. No maturity or quality score change. Hosted CI and production deployment/behavior verification remain pending.


## 2027-01-01 scoped workflow correction

The calculator required users to manually convert laboratory mL volumes to L. Added an explicit unit selector for both amount and mass modes and normalize using the existing volume converter, retaining mol/L results and invalid-input checks. Existing reference coverage is sufficient: Omni Molarity and MilliporeSigma unit-specific workflows; retained prior documentation-based evidence. No new dependency, copied implementation, source or data adoption. Quality dimensions: functional completeness and reliability, with interaction clarity where applicable. All three focused chemistry/engineering suites pass (46 model tests combined). Desktop/mobile standalone behavioral regression added in `jan1-chem-engineer.spec.ts`; combined browser and deployment verification pending. No score or maturity promotion. Next: Review reciprocal solve modes.
