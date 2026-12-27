---
tool: electrical-power
name: "Electrical Power Calculator"
classification: utility
subject: "Engineering"
route: /utilities/electrical-power
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Electrical Power Calculator

## Purpose and users

Solve power, voltage, current, or resistance from consistent circuit values. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [All About Circuits: Ohm’s Law](https://www.allaboutcircuits.com/textbook/direct-current/chpt-2/voltage-current-resistance-relate/) — Study explicit assumptions, variable relationships, and worked examples; keep circuit quantities tied to the same reference points.

- [DigiKey Ohm’s Law calculator](https://www.digikey.com/en/resources/conversion-calculators/conversion-calculator-ohms) (competitive, 2026-12-27): solves voltage, current, resistance and power together; allow users to select a known pair and derive the remaining quantities without changing circuit assumptions.
- [EEPower Electrical Power Calculator](https://eepower.com/tools/electrical-power-calculator/) (competitive, 2026-12-27): offers units for each of the four quantities and computes two missing values; preserve explicit unit conversions and DC resistive-load caveats.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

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
- `apps/lycium-web/src/components/Utilities/engineeringUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added selectable SI prefix selectors (`µ`, `m`, base, `k`, `M`) for power, voltage, current, and resistance in `ElectricalPowerUtility`, backed by `solveElectricalPowerWithPrefixes` in `engineeringUtilityModel.ts`, plus a base-SI reference note whenever non-base prefixes are active. Verification: TypeScript, 11 `engineeringUtilityModel.test.ts` unit tests, and LOC guard pass; Playwright assertion added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Provide selectable SI prefixes for voltage, current, resistance and power, avoiding manual milli/kilo conversions.

## 2026-12-23 scoped improvement

[DigiKey Ohm's Law calculator](https://www.digikey.com/en/resources/conversion-calculators/conversion-calculator-ohms) reviewed as workflow reference for two inputs solving four related quantities. Fixed extra-input consistency threshold so low-power, microamp/millivolt circuits cannot accept substantially contradictory quantities just because they're smaller than one SI unit. Retains positive ideal resistive circuit constraints and existing selectable SI prefixes.

Verification: exact refreshed production build/typecheck succeeded, 68 targeted model tests and 30 desktop/mobile browser cases across this and the carried-over batch passed, including dark Quick Tools for selected flows. No maturity or quality score change. Hosted CI and production deployment/behavior verification remain pending.
