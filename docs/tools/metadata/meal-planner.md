---
tool: meal-planner
name: "Meal & Grocery Planner"
classification: utility
subject: "General"
route: /utilities/meal-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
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
