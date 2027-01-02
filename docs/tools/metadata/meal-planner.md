---
tool: meal-planner
name: "Meal & Grocery Planner"
classification: utility
subject: "General"
route: /utilities/meal-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Meal & Grocery Planner

## Purpose and users

Plan meals across a week and maintain a local grocery checklist.

## Verified baseline

- Meals and grocery entries use `lycium-meal-grocery-v1` in `apps/lycium-web/src/components/Utilities/MealPlannerUtility.tsx`.
- Grocery items can be checked and removed; saved data now loads before persistence writes.

## 2026-12-15 scoped refinement

Added Markdown export of all seven planned meals and the grocery list with gathered status. Added a gathered count, progress bar, and clear-gathered action. Meal fields and responsive grocery rows now use Lycium visual tokens and accessible state labels.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-16 utility follow-up

Undo restores the most recently cleared gathered groceries.

[Mealie](https://github.com/mealie-recipes/mealie/tree/9e3aa31f5f162d00ee360d6e5e55394255f6343d) (AGPL-3.0) is a reference for meal plans and shopping lists. Reference only, with no upstream code copied.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.

## 2026-12-26 reference-guided pass

Rename groceries without clearing gathered status; repeated clear-gathered actions can all be recovered within the session.

Reference workflow evidence (first-party documentation, reviewed Dec 26): [Bring item and list help](https://www.getbring.com/help-center-main-categories/items-lists) documents editing item details; [AnyList](https://www.anylist.com/lists) documents grocery item notes and quantities. Both establish editing rather than recreating an item.

Open-source implementation decision: Mealie reference remains pinned above; no code imported. Existing local React components and storage formats retained; no new dependencies or licensing obligations.

Acceptance: all 10 desktop/mobile cases in `e2e/dec26-household.spec.ts` passed using minified React component fixtures (not native routes). Combined build, hosted CI, actual route and production verification pending. No maturity promotion.

## External references

- [Mealie](https://github.com/mealie-recipes/mealie/tree/9e3aa31f5f162d00ee360d6e5e55394255f6343d)
- [Bring item and list help](https://www.getbring.com/help-center-main-categories/items-lists)
- [AnyList](https://www.anylist.com/lists)


## 2026-12-29 workflow refinement

Restore the most recently individually removed grocery at its original list position with gathered state intact, including when the list became empty; cancel a removed item editing draft. Existing Bring/AnyList documented checklist workflows and pinned Mealie reference support recovery of local list state. No code imported. Route acceptance in e2e/dec29-life.spec.ts. Remaining: quantities and meal-to-grocery associations.

Quality dimensions: functional completeness, reliability, UI/UX. Existing reference coverage and local-only storage/privacy retained; no maturity change. Integrated desktop/mobile and production verification pending.


## 2027-01-02 bounded workflow refinement

- Reference-driven selection: Bring/AnyList checklist editing workflows and existing pinned reference-only Mealie recipe/shopping-list implementation. No new external dependency or external source copied; use existing browser-local state, shared search/recovery helpers and data model. Existing upstream implementation evidence remains reference-only, not a licensing or parity claim.
- Improvement: Grouped clear undo previously appended gathered goods at the end, destroying checklist order. Save each clear's item positions, then reverse the clear batches in chronological undo order; repeated clear actions restore every gathered item at its previous position while preserving later edits on remaining items.
- User verification: dedicated actual route acceptance in `apps/lycium-web/e2e/jan2-life.spec.ts`; targeted deterministic life/goal/habit/reading/journal model tests passed (24/24). Integrated desktop/mobile, CI and live acceptance pending release. No quality score, maturity, visibility, or storage contract change.
- Remaining: No meal-to-grocery integration or quantities.
