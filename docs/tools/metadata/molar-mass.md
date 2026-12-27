---
tool: molar-mass
name: "Molar Mass"
classification: utility
subject: "Chemistry"
route: /utilities/molar-mass
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Molar Mass

## Purpose and users

Calculate a compound’s molar mass from its chemical formula. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.
- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Omni Molar Mass Calculator](https://www.omnicalculator.com/chemistry/molar-mass) — competitive; Supports composition-based atom count and total mass; expose individual element contributions and precision policy.
- [MilliporeSigma mass molarity calculator](https://www.sigmaaldrich.com/US/en/support/calculators-and-apps/mass-molarity-calculator) — adjacent workflow; Uses formula weight in practical concentration calculations; provide a clear g/mol result that users can enter into a separate concentration calculator.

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
- `apps/lycium-web/src/chemistry-core/chemistryCore.test.ts`
- `apps/lycium-web/src/components/Molecule/moleculeModel.test.ts`
- `apps/lycium-web/src/components/Practice/domainFunctions.test.ts`
- `apps/lycium-web/src/components/Utilities/chemistryUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Show an element-by-element mass contribution bar with percentages and atom counts. Values use the shared formula parser and authoritative element atomic weights; rows sort by mass contribution. Verified on desktop/mobile and inspected in the rendered route.


## 2026-12-27 — Focused workflow repair

- Reference-only workflow/technical benchmark: [WebQC Molar Mass Calculator](https://www.webqc.org/mmcalc.php). Reviewed published documentation/product instructions, not a hands-on comparison. Formula entry and elemental mass breakdown provide a clear useful result and distinguish valid from invalid chemistry.
- Implementation: Normalize pasted Unicode subscripts and guard against unsafe composition counts; use a text keyboard and omit copying when no valid result exists.
- Evidence: 36 targeted model tests across chemistry, data, hypothesis and logic suites passed locally; standalone desktop/mobile acceptance cases contributed in `dec27-education.spec.ts` for integrated verification. Ca(OH)₂ equals ASCII input; unsafe nested counts rejected; invalid symbol hides copy.
- Quality dimensions: functionality, reliability, usability, accessibility/interoperability as applicable; no score or maturity promotion. Processing remains local; no external service, dependency or copied source. This bounded repair uses existing primitives, not a major new capability.
- Next review: production browser verification, keyboard/screen reader behavior and narrow layout; benchmark broader representative workflows against references before making parity claims.
