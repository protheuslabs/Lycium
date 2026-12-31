---
tool: boolean-algebra
name: "Boolean Algebra Playground"
classification: utility
subject: "Mathematics"
route: /utilities/boolean-algebra
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Boolean Algebra Playground

## Purpose and users

Helps CS and digital-logic students parse boolean expressions into truth tables, canonical SOP/POS terms, interactive variable toggles, and Quine-McCluskey minimized SOP forms.

## External references

- [Academo logic gate simulator](https://academo.org/demos/logic-gate-simulator/) (competitive/workflow; first-party page reviewed 2026-12-27, not executed). Interactive gate inputs illustrate outputs; compare synchronized input toggles and output truth values for expression debugging.
- [GeoGebra compound statements](https://www.geogebra.org/m/WdSGVuyq) (workflow; first-party page reviewed 2026-12-27, not executed). Explore compound statement truth values; compare explicit intermediate expressions and truth-table interpretation.

- [MDN Web Docs: Logical Operators](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_AND) — Operator precedence conventions adapted alongside standard hardware boolean notation.

## Verified baseline

- Implemented recursive-descent parser, AST evaluator, and Quine-McCluskey solver (`analyzeBooleanExpression`, `simplifyMinterms`) in `apps/lycium-web/src/components/Utilities/booleanAlgebraModel.ts`.
- Added truth table & toggle UI in `apps/lycium-web/src/components/Utilities/BooleanAlgebraUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/booleanAlgebraModel.test.ts`

## Next review

Inspect responsive truth table layout at 375px width and light/dark themes.

## 2026-12-16 compact workflow follow-up

Added truth-table CSV export, switch reset and a keyboard-accessible scroll region.

TypeScript and targeted tests checked. Picker grouping and checklist filtering were verified in the local browser; other browser interactions remain pending.


## 2026-12-17 portfolio consolidation

Added Gray-code Karnaugh maps, selectable minterms and connected expression diagrams. Existing minimization remains in use.


## 2026-12-27 — Focused workflow repair

- Reference-only workflow/technical benchmark: [SymPy Logic documentation](https://docs.sympy.org/latest/modules/logic.html). Reviewed published documentation/product instructions, not a hands-on comparison. Explicit negation and implication AST operators provide reference for truth-table behavior; compare logical results rather than copying parser.
- Implementation: Recognize postfix complement directly on grouped expressions and chains rather than rewriting a single character; implication chains associate right-to-left unless parenthesized.
- Evidence: 36 targeted model tests across chemistry, data, hypothesis and logic suites passed locally; standalone desktop/mobile acceptance cases contributed in `dec27-education.spec.ts` for integrated verification. Truth rows compare AB′ and grouped/repeated complements; distinguish A→B→C and (A→B)→C.
- Quality dimensions: functionality, reliability, usability, accessibility/interoperability as applicable; no score or maturity promotion. Processing remains local; no external service, dependency or copied source. This bounded repair uses existing primitives, not a major new capability.
- Next review: production browser verification, keyboard/screen reader behavior and narrow layout; benchmark broader representative workflows against references before making parity claims.


## 2026-12-31 workflow refinements

Existing SymPy Logic and Academo reference workflows support trustworthy, equivalent simplified expressions. Previous prime chart used greedy set cover despite its exact minimization claim; select the minimum number of implicants and then literals by bounded memoized search, including minterm 31. Limit pasted formulas to 1,000 characters. Model regressions check eight-state cover where former greedy produced five terms instead of four, equivalent truth tables and oversized input; production browser verification pending. Further gap: richer equivalence comparisons and larger truth tables. No maturity promotion or competitor parity claim.
