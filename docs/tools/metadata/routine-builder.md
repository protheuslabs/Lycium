---
tool: routine-builder
name: "Routine Builder"
classification: utility
subject: "Study & Teaching"
route: /utilities/routine-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Routine Builder

## Purpose and users

Build a timed sequence of routine steps, mark progress, and reset the checklist for another run.

## 2026-12-15 scoped refinement

Routine steps can be moved up or down, preserving user-selected execution order. Local-state loading now completes before writing to the saved routine. Added duration/completion summary, progress indicator, accessible complete/reorder actions, and responsive step cards.

Verification: targeted ESLint exited 0 with the existing hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 utility follow-up

Inline step editing updates duration while retaining completion and order.

[Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb) (AGPL-3.0) is a reference for task editing. Reference only, with no upstream code copied.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.

## 2026-12-26 workflow refinement

[TickTick habit editing](https://help.ticktick.com/articles/7055781878401335296) and [Microsoft To Do restore tasks](https://support.microsoft.com/en-us/todo/create-edit-delete-and-restore-tasks) (competitive workflows): correct routine details and recover accidental deletions. Lycium does not silently substitute five minutes when duration is blank/invalid; positive whole-minute entries are required. An undo action restores the last removed step at its former position with completion state intact. Undo is in-session only.

Implementation decision: Existing Vikunja pinned AGPL reference is reference-only. No additional implementation copied or dependency added; small native correction using the existing local-state shape.

Verification: scoped model/browser regressions added in dec26-productivity; hosted and production verification pending. Maturity unchanged.

## External references

- [Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb)
- [TickTick habit editing](https://help.ticktick.com/articles/7055781878401335296)
- [Microsoft To Do restore tasks](https://support.microsoft.com/en-us/todo/create-edit-delete-and-restore-tasks) — historical recovery pattern only; [migration notice](https://support.microsoft.com/en-us/planner/to-do-to-planner) reviewed 2026-12-27 announces retirement of To Do apps. Do not select it as a future dependency.
- [Routinery templates](https://www.routinery.app/routines) — competitive workflow; reviewed 2026-12-27. Timed ordered steps and reusable routines suggest clear step-duration and reset behavior. Reference only, no app/account test or source reuse.

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.


## 2026-12-29 workflow refinement

Undo routine reset within the session while retaining subsequent explicit checkoffs, instead of irreversibly discarding progress. Existing Routinery routine and TickTick habit reference workflows inform reusable ordered steps and reset; pinned Vikunja remains reference-only. No code imported. Route acceptance in e2e/dec29-life.spec.ts. Remaining: running step timers.

Quality dimensions: functional completeness, reliability, UI/UX. Existing reference coverage and local-only storage/privacy retained; no maturity change. Integrated desktop/mobile and production verification pending.


## 2027-01-02 bounded workflow refinement

- Reference-driven selection: Routinery reusable timed routines and TickTick recurring habit workflows; existing pinned Vikunja is reference-only. No new external dependency or external source copied; use existing browser-local state, shared search/recovery helpers and data model. Existing upstream implementation evidence remains reference-only, not a licensing or parity claim.
- Improvement: Repeated reset previously accumulated checked steps from earlier runs; undo after a subsequent run could wrongly mark older steps complete. Undo now restores only the most recent reset's completion set, still respecting checkoffs that follow that reset.
- User verification: dedicated actual route acceptance in `apps/lycium-web/e2e/jan2-life.spec.ts`; targeted deterministic life/goal/habit/reading/journal model tests passed (24/24). Integrated desktop/mobile, CI and live acceptance pending release. No quality score, maturity, visibility, or storage contract change.
- Remaining: No background countdown timer execution.
