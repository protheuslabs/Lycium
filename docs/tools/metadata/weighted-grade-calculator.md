---
tool: weighted-grade-calculator
name: "Weighted Grade Calculator"
classification: utility
subject: "Study & Teaching"
route: /utilities/weighted-grade-calculator
priority: high
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Weighted Grade Calculator

## Purpose and users

Calculate a course grade from category scores and weights totaling 100%. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

High. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Calculator.net Grade Calculator](https://www.calculator.net/grade-calculator.html) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** This specific entry supports percentage/point weights and letter or numeric grades; benchmark input formats rather than the generic directory.
- [RapidTables Grade Calculator](https://www.rapidtables.com/calc/grade/grade-calculator.html) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Handles partially completed weights and target grade; benchmark warning about unresolved weights and transparent remaining-grade assumptions.
- [CalculatorSoup Grade Calculator](https://www.calculatorsoup.com/calculators/statistics/grade-calculator.php) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Weighted average calculation provides an independent reference for transparent input weighting and result interpretation.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check first-use clarity, local persistence, and export/recovery; remove one friction point only if the current flow demonstrates it. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check anonymous first-use flow, clear defaults, persistence, mobile use, and accessible controls.
- **Correctness constraints:** Make scoring and timing assumptions explicit; grading scales and institutional policies vary.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a what-if mode where students can change future category scores and immediately see the projected overall grade. Select a category and enter a projected score; the existing weighted-grade model recalculates the result. Verified by desktop/mobile browser checks.

## 2027-01-01 pending category projection

- The existing RapidTables partial-weight reference motivates distinguishing ungraded work from a scored zero. A dash explicitly represents a pending score; current grades normalize by scored category weight and disclose that denominator. The what-if control can fill a pending category without treating other pending work as zero. Full course weights still must total 100%.
- Model regression passed; standalone browser regression covers a pending 60%-weight category, a hypothetical result, and a real zero. No persistence or new dependency. Next: assess a row-oriented grade entry workflow; no maturity promotion.
