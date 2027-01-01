---
tool: equation-balancer
name: "Equation Balancer"
classification: utility
subject: "Chemistry"
route: /utilities/equation-balancer
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Equation Balancer

## Purpose and users

Balance chemical equations while conserving atoms and charge. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Omni Chemical Equation Balancer](https://www.omnicalculator.com/chemistry/chemical-equation-balancer) (competitive, 2026-12-27): separate reactant and product inputs and explain coefficient versus subscript distinction; maintain formula identity and show conservation checks.
- [Chem21 Equation Balancer](https://www.chem21labs.com/reference/BalancingEquations.cfm) (workflow, 2026-12-27): interactive atom and charge totals highlight mismatched sides; add a truthful per-element and charge audit for entered equations.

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
- `apps/lycium-web/e2e/tools-landing.spec.ts`
- `apps/lycium-web/src/components/Utilities/chemistryUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08: Added an atom conservation comparison showing entered reactant/product counts beside solver-balanced counts, with mismatches highlighted. Verified `H2 + O2 -> H2O` displays oxygen as 2 / 1 before and 2 / 2 after balancing; focused chemistry tests and TypeScript passed, and desktop/mobile browser rendering was reviewed. Remaining limit: count comparison uses the existing supported species parser and does not broaden equation syntax.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display before-and-after atom counts in a compact conservation table, highlighting any imbalances.


## 2026-12-27 — Focused workflow repair

- Reference-only workflow/technical benchmark: [WebQC chemical equation balancer](https://www.webqc.org/balanced-equation-). Reviewed published documentation/product instructions, not a hands-on comparison. Ionic charge notation is an explicit part of equation input and species identity; result must preserve charged species and phases.
- Implementation: Preserve charges and phases in displayed balanced equations, export editable ASCII instead of typographic-only subscript output, and suppress copying an invalid result.
- Evidence: 36 targeted model tests across chemistry, data, hypothesis and logic suites passed locally; standalone desktop/mobile acceptance cases contributed in `dec27-education.spec.ts` for integrated verification. Ag+/Cl− aqueous precipitation preserves phase and charge and copied result parses identically.
- Quality dimensions: functionality, reliability, usability, accessibility/interoperability as applicable; no score or maturity promotion. Processing remains local; no external service, dependency or copied source. This bounded repair uses existing primitives, not a major new capability.
- Next review: production browser verification, keyboard/screen reader behavior and narrow layout; benchmark broader representative workflows against references before making parity claims.


## 2027-01-01 scoped workflow correction

The solver balanced net charge but the visible conservation grid only showed elements, concealing an entered ionic mismatch. Add the actual entered and balanced net-charge totals only when ionic species are present, preserving neutral equation layout and coefficients. Model regression first failed before the change. Existing reference coverage is sufficient: Chem21 conservation audit and Omni balancing workflow; retained prior documentation-based evidence. No new dependency, copied implementation, source or data adoption. Quality dimensions: functional completeness and reliability, with interaction clarity where applicable. All three focused chemistry/engineering suites pass (46 model tests combined). Desktop/mobile standalone behavioral regression added in `jan1-chem-engineer.spec.ts`; combined browser and deployment verification pending. No score or maturity promotion. Next: Review charge conservation presentation for more involved ionic equations.
