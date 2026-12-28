---
tool: ideal-gas-law
name: "Ideal Gas Law Calculator"
classification: utility
subject: "Chemistry"
route: /utilities/ideal-gas-law
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Ideal Gas Law Calculator

## Purpose and users

Solve pressure, volume, amount, or absolute temperature using PV = nRT. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Omni Ideal Gas Law](https://www.omnicalculator.com/physics/ideal-gas-law) — competitive; Solves an unknown from the other three state variables and explains ideal-gas assumptions; provide explicit unknown selection and consistent unit conversion.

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

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added unit selectors for pressure (`kPa`, `atm`, `bar`, `Pa`, `mmHg`, `psi`), volume (`L`, `mL`, `m³`), and temperature (`K`, `°C`, `°F`) backed by `solveGasLawWithUnits` in `chemistryReferenceUtilityModel.ts`, converting inputs to consistent `kPa·L·mol·K` calculation units and displaying the consistent SI note whenever non-SI units are chosen. Verification: TypeScript and 10 chemistry reference model unit tests pass; Playwright assertion added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add common pressure, volume and temperature unit selectors with automatic conversion to consistent calculation units.

## 2026-12-28 scoped correctness pass

A finite consistent-unit result could overflow when converted to Pa; reject an unrepresentable final value instead of displaying nonnumeric output.

Existing references (Omni Ideal Gas Law) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.
