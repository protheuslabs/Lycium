---
tool: ohms-law
name: "Ohm’s Law Calculator"
classification: utility
subject: "Engineering"
route: /utilities/ohms-law
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Ohm’s Law Calculator

## Purpose and users

Solve voltage, current, or resistance using V = IR. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [All About Circuits: Ohm’s Law](https://www.allaboutcircuits.com/textbook/direct-current/chpt-2/voltage-current-resistance-relate/) — Study explicit assumptions, variable relationships, and worked examples; keep circuit quantities tied to the same reference points.

- [All About Circuits calculator](https://www.allaboutcircuits.com/tools/ohms-law-calculator/) — **competitive; reviewed 2026-12-27.** Any two known quantities solve the remaining one; label missing versus zero values.
- [DigiKey Ohm's Law](https://www.digikey.com/en/resources/conversion-calculators/conversion-calculator-ohms?msockid=0b80f2175a1f60d3238ae4cb5b3b6159) — **competitive; reviewed 2026-12-27.** Voltage/current/resistance/power quantities; standardize unit selection and power context.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a live series-circuit diagram with voltage, current and resistance at their corresponding locations. Browser review verified solved values on desktop and 375px mobile; no horizontal overflow.


## 2027-01-01 scoped workflow correction

Changing solve-for discarded the previous result and forced re-entry of an already known valid value. Carry only a successfully solved prior field into the new known input and blank the selected unknown; the model’s positive-value domain is unchanged. Existing reference coverage is sufficient: All About Circuits calculator and DigiKey Ohm’s Law; retained prior documentation-based evidence. No new dependency, copied implementation, source or data adoption. Quality dimensions: functional completeness and reliability, with interaction clarity where applicable. All three focused chemistry/engineering suites pass (46 model tests combined). Desktop/mobile standalone behavioral regression added in `jan1-chem-engineer.spec.ts`; combined browser and deployment verification pending. No score or maturity promotion. Next: Check whether unit selectors are warranted without changing the base-unit model.
