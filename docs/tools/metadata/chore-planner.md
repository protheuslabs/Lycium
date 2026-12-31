---
tool: chore-planner
name: "Chore Planner"
classification: utility
subject: "General"
route: /utilities/chore-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-31
---

# Chore Planner

## Purpose and users

Maintain a browser-local household or dorm checklist grouped by daily, weekly, and monthly cadence.

## 2026-12-15 scoped refinement

Added cadence filtering and a completion progress bar with a reset-completed action. The checklist uses accessible completion state and clearer responsive rows. Local-storage persistence now waits for saved state to load.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-16 planner editing refinement

Added inline title and cadence editing with compact save/cancel controls. Edits retain completion status.

Verification includes deterministic edit validation and desktop/mobile browser persistence checks.

## External references

- [Todoist bulk edits](https://www.todoist.com/help/todoist/features/add-or-manage-multiple-tasks-in-todoist-PcPoskdUp) — Help documents uncompleting selected completed tasks in bulk.
- [ClickUp Bulk Action Toolbar](https://help.clickup.com/hc/en-us/articles/6309768265495-Manage-tasks-with-the-Bulk-Action-Toolbar) — Help documents status changes limited to selected tasks.

First-party documentation reviewed 2026-12-25; no signed-in reference session or code/assets copied.

## 2026-12-25 reference-backed workflow refinement

**Reset only the visible cadence/search group.** Previously a user looking at daily chores could click Reset completed and inadvertently clear weekly/monthly records. Reset now is explicitly limited to the currently visible frequency and search results, disabled if none are complete. With no filters the existing all-completed reset remains available.

Verification: scoped minified React production-mode component workflows on Desktop Chromium and Pixel 7; route regression added in `apps/lycium-web/e2e/dec25-planning-parity.spec.ts`. Focused model tests and strict scoped TypeScript pass. Full app CI, standalone/Quick Tools integration and production deployment checks remain pending; maturity unchanged. Next: verify actual deployed workflow on both profiles.

## 2026-12-28 recover accidental removal

Instant deletion previously removed both a chore and its completion state with no recovery. Add same-session undo restoring the original identity/frequency/check-in and avoiding duplicates, alongside existing completion and cadence controls. Reuse the established local checklist undo pattern; no dependency or source adoption. Existing reference coverage remains applicable. Route regression in `e2e/dec28-life.spec.ts` exercises a completed chore, removal, recovery and reload. Next: evaluate individual recurring due dates. Maturity unchanged.

## 2026-12-31 Recover chores in their original checklist sequence

Existing Todoist and ClickUp bulk-task workflow references remain adequate. Previous cumulative undo appended restored chores instead of returning them to their original sequence, disrupting household routine order. Reuse internal localListUndo and preserve checklist position, identity/frequency and completed state even after multiple removals. No upstream code or dependency adopted. Next: individual recurring due dates remain to be assessed.

Verification: source inspection and focused internal model regressions in `apps/lycium-web/src/components/Utilities/dec31LifeModel.test.ts` and `localListUndo.test.ts` (7 tests passing locally in the combined slice). Dedicated direct-route acceptance in `apps/lycium-web/e2e/dec31-life.spec.ts`; combined desktop/mobile browser checks and deployment verification pending. No maturity promotion or production claim.
