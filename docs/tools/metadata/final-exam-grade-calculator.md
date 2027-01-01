---
tool: final-exam-grade-calculator
name: "Final Exam Grade Calculator"
classification: utility
subject: "Study & Teaching"
route: /utilities/final-exam-grade-calculator
priority: high
review_status: cataloged-implementation-review-pending
last_substantive_review: 2026-12-13
---

# Final Exam Grade Calculator

## Purpose and users

Estimate the final exam score needed to reach a target course grade. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

High. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net Final Grade Calculator](https://www.calculator.net/grade-calculator.html) (competitive, 2026-12-27): documents required final exam score using current grade, desired grade, and exam weight; compare support for percentage and letter-grade inputs and show infeasible targets clearly. Public reference page reviewed, no code or assets reused.

- [RogerHub Final Grade Calculator](https://rogerhub.com/final-grade-calculator/) — Competitive benchmark for target grade, current grade, final exam weight, and infeasible outcomes.
- [Canvas What-If Grades](https://community.canvaslms.com/html/assets/Canvas_Basics_Guide.pdf#page=159) — Workflow reference for distinguishing entered hypothetical scores from absent grades.

## Open-Source Implementations

Reviewed 2026-12-13.

- **Reference only; local implementation retained.** [CS61B Grade Calculator](https://github.com/mischathompson/cs61b-gradecalculator), fa6ae37b874f756579aba18859f24006c0839de9: reviewed [JavaFX input and score workflow](https://github.com/mischathompson/cs61b-gradecalculator/blob/fa6ae37b874f756579aba18859f24006c0839de9/src/sample/Main.java), [target-band tests](https://github.com/mischathompson/cs61b-gradecalculator/blob/fa6ae37b874f756579aba18859f24006c0839de9/src/sample/FullGradeCalculatorTests.java), and [MIT license](https://github.com/mischathompson/cs61b-gradecalculator/blob/fa6ae37b874f756579aba18859f24006c0839de9/LICENSE). Its JavaFX desktop runtime ([OpenJFX license](https://github.com/openjdk/jfx/blob/master/LICENSE)) and JUnit tests do not fit static browser deployment; exact historical dependency versions/terms are not pinned, so broader reuse rights were not assessed. Course-specific grade bands are not portable; only the target test pattern is relevant. No source copied.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- This pass reviewed the correctness and reliability gaps below; independent quality scoring and comprehensive competitive parity remain unassessed.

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

- [x] Show the required exam scores for several target letter grades in one compact table. The current, completed-weight, and final-weight inputs recalculate common 90/80/70/60% targets using the existing exam-score model; unattainable scores are labeled. Verified by desktop/mobile browser checks.

## 2026-12-13 improvement pass

A blank grade was treated as entered zero, and 92.9% target at 90% current with 71/29 weights could be labeled impossible despite being reachable with exactly 100%. The calculator now waits for entered percentages, accepts explicit zero, and handles floating-point noise at the attainable boundaries. Inputs stay local; course-specific grading and extra credit remain excluded.

- Quality dimensions: correctness and reliability; no score change.

## 2026-12-18 minimum-score correctness

With a 90% target, 90.2495% on completed work, and an 80/20 split, an 89% final gives 89.9996%, below the target. The previous nearest-hundredth display suggested 89%. Both the result and target table now give 89.01%, rounding attainable minimums upward while retaining exact hundredths. The existing RogerHub target workflow and pinned CS61B reference above remain sufficient; no new dependency or reused source. Browser regression: grade-calculator-minimums.spec.ts. No maturity or rating change.

## 2027-01-01 attainable grade range

- Existing RogerHub/Calculator.net target workflows expose feasible and infeasible exam outcomes. Previously a learner saw needed scores, but not the best and worst achievable course grade. The valid current grade/weight calculation now shows both endpoints for exam scores of 0 and 100, and hides them when input is invalid. Range labels remain percentage estimates.
- Existing required-score tests pass; standalone browser regression covers the initial range, edits and invalid weights. No new dependency. Next: consider user-defined target bands separately; no maturity promotion.
