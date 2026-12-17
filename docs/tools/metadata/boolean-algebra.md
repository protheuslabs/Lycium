---
tool: boolean-algebra
name: "Boolean Algebra Playground"
classification: utility
subject: "Mathematics"
route: /utilities/boolean-algebra
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Boolean Algebra Playground

## Purpose and users

Helps CS and digital-logic students parse boolean expressions into truth tables, canonical SOP/POS terms, interactive variable toggles, and Quine-McCluskey minimized SOP forms.

## External references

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
