---
tool: fraction-calculator
name: "Fraction Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/fraction-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: 2026-12-13
---

# Fraction Calculator

## Purpose and users

Add, subtract, multiply, and divide simplified fractions and mixed numbers. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Calculator.net Fraction Calculator](https://www.calculator.net/fraction-calculator.html) — Competitive benchmark for mixed numbers and decimal/fraction conversions; Lycium can accept them in the same workflow.
- [math.js fraction function](https://mathjs.org/docs/reference/functions/fraction.html) — Technical reference for exact operations and conversions, including string inputs.

## Open-Source Implementations

Reviewed 2026-12-13.

- **Reference only; local implementation retained.** [Fraction.js](https://github.com/rawify/Fraction.js), 9aa0f355e5d6c25d10bce7a7ab25a3a4bd074942 (package 5.3.4): reviewed its [string parser and arithmetic](https://github.com/rawify/Fraction.js/blob/9aa0f355e5d6c25d10bce7a7ab25a3a4bd074942/src/fraction.js), [tests](https://github.com/rawify/Fraction.js/blob/9aa0f355e5d6c25d10bce7a7ab25a3a4bd074942/tests/fraction.test.js), [manifest](https://github.com/rawify/Fraction.js/blob/9aa0f355e5d6c25d10bce7a7ab25a3a4bd074942/package.json), and [MIT license](https://github.com/rawify/Fraction.js/blob/9aa0f355e5d6c25d10bce7a7ab25a3a4bd074942/LICENSE). No runtime platform dependency listed. Preserve copyright/license on any future source reuse. Native BigInt in this app already supports the needed workflow; use upstream cases as comparison when evaluating recurring decimals or broader syntax, but do not add a dependency for this bounded change. No source copied.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- This pass reviewed the correctness and reliability gaps below; independent quality scoring and comprehensive competitive parity remain unassessed.

## Candidate first-pass improvement

After inspecting actual input and result flows, test whether a compact domain/range explanation or worked example would prevent common misinterpretations. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check boundary cases, keyboard entry, readable notation, and whether an explanation helps validate results.
- **Correctness constraints:** Document domain restrictions, precision/rounding, and treatment of undefined or ill-conditioned inputs.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/src/components/Utilities/mathUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added a reusable stacked-fraction result renderer that visualizes whole number, numerator, and denominator with an accessible label. Verified in Chromium with `2 1/4`; TypeScript and focused math model tests pass. Mobile/theme review pending.

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display numerator and denominator as properly formatted stacked fractions, including the resulting calculation. Verified 2026-12-08 in Chromium with 2 1/4; desktop result confirmed, theme/mobile review pending.

## 2026-12-13 improvement pass

Negative results formatted with a Unicode minus did not paste back, and finite decimal values were rejected. The model now accepts pasted minus/fraction slash variants and converts finite decimal digits exactly to BigInt fractions. No stored state or network dependency. Next: compare recurring-decimal syntax and copy affordances.

- Quality dimensions: correctness and reliability; no score change.

## 2026-12-21 scoped reliability pass

Pasted fraction glyphs such as ½ and −1½ now normalize to their exact ordinary/mixed fraction equivalents. Invalid mixed text remains rejected.

Existing Calculator.net, math.js and Fraction.js references retained. The scoped input normalization uses native Unicode NFKC and does not change arithmetic or adopt a parser. Existing local models and UI primitives retained, no new dependencies or remote processing. This does not reassess maturity.

## 2026-12-28 scoped correctness pass

Typing or pasting a whole decimal with a trailing point (12.) showed an error; it now parses exactly, while a bare point is rejected.

Existing references (Calculator.net and math.js fraction references) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.

## 2027-01-02 scoped workflow pass

- Exact recurring decimals: the prior parser rejected `0.(3)`; accept a bounded parenthesized repeat suffix using the existing BigInt rational model (including negative, non-repeating prefix, and repeating nines).
- Truthful decimal result: distinguish exact terminating display from rounded approximations by rationally comparing the displayed decimal with the computed fraction. Use ≈ only when needed; normal exact outputs and stacked fraction representation remain intact.
- Existing Calculator.net / math.js references meet the simple-tool floor; pinned Fraction.js parser and tests above remain a suitable reference-only implementation; the pinned tests were rechecked on 2027-01-02 and include positive/negative parenthesized repeats like 123.4(56). No dependency or copied code.
- Verification: unit regression suite `jan2-math.test.ts` and existing focused suites passed (64/64 overall; eight new scenarios initially red). Standalone workflow checks in `jan2-math.spec.ts` await shared local browser/production verification. Next: explore an independent clipboard result workflow. Quality impact: functional completeness and correctness, no score or maturity promotion.
