---
tool: decision-matrix
name: "Decision Matrix"
classification: utility
subject: "Study & Teaching"
route: /utilities/decision-matrix
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Decision Matrix

## External references

- [ASQ weighted decision matrix](https://asq.org/quality-resources/decision-matrix) (workflow reference): weighted criteria and ratings precede interpretation; avoid declaring a winner without any criteria.
- [Excel SUMPRODUCT](https://support.microsoft.com/en-us/excel/functions/sumproduct-function) (reusable technical pattern): multiply corresponding criteria weights and ratings before summing; compare unrounded weighted totals, not rounded percentages.

Sources checked 2026-12-11 through first-party documentation or public pages. Competitor accessibility, mobile experience, privacy, and relative performance were not independently evaluated.

## Improvement history

- 2026-12-11: Inputs could report values outside the stated scales; equal scores or an empty matrix still showed a unique winner. Inputs and calculations now use the same bounds and the score table scrolls within the workspace so weight controls stay reachable on phones, true ties are named, and no criteria produces no ranking.
- 2026-12-15: Options can now be removed, and the score table presents ranked alternatives with the leader row and weighted-score summary emphasized. Targeted ESLint and whitespace checks pass. Typecheck and rendered review remain pending because the local dev server stalled during compile and the browser transport closed.

## Next review

Explain missing ratings and evaluate export for group decision workflows. No competitive parity or numerical quality rating assigned by this pass. Verify remaining visual, performance and interoperability requirements before deciding maturity.

### Quality dimensions and limits

Functionality, reliability, and usability. Matrix entries remain transient component state; this pass adds no network request. Export and mobile wide-table workflows still need review. No competitive parity assigned.

## 2026-12-16 compact workflow follow-up

Added CSV export of criteria, weighted scores and rankings, with spreadsheet formula escaping.

TypeScript and targeted tests checked. Picker grouping and checklist filtering were verified in the local browser; other browser interactions remain pending.

## 2026-12-25 scoped workflow pass

The criteria, weights, options, and scores now persist locally so a comparison survives a reload. Scoring and CSV export are unchanged.
