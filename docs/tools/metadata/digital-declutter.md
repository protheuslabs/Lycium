---
tool: digital-declutter
name: "Digital Decluttering Workspace"
classification: utility
subject: "General"
route: /utilities/digital-declutter
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-31
---

# Digital Decluttering Workspace

## Purpose and users

Track cleanup actions across digital areas such as email, downloads, browser tabs, and cloud storage.

## 2026-12-15 scoped refinement

Area filters and a remove-completed action make larger lists easier to work through. Empty saved lists now remain empty after reload rather than repopulating defaults. Progress, task rows, and custom-action fields use responsive Lycium theme styles and accessible labels; persistence waits for initial hydration.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 cleanup follow-up

Added a compact undo action after removing completed tasks. Restored tasks retain their completion status.

[Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb) provides a task-management reference (AGPL-3.0). Lycium keeps its existing local checklist and adds a small reversible removal action. Reference only. No upstream code was copied.

Verification: targeted desktop/mobile browser checks cover the updated workflow.

## 2026-12-26 reference workflow pass

[Todoist completed tasks](https://www.todoist.com/help/todoist/features/view-completed-tasks-in-todoist-J19h2s) documents showing, restoring and bulk deleting completed items; [Vikunja filters](https://vikunja.io/help/filters/) describes status/search filtering. Workflow references reviewed via first-party docs, not hands-on external apps. Existing Vicunja implementation review above remains reference-only; no code or dependencies reused. Previously completion had no filter and "Remove completed" could delete hidden tasks across filters and replace the prior undo. Added explicit all/to-do/completed views and scoped removal based on visible results with cumulative undo. Overall completion remains global; area filter clears when last item disappears. No automatic deletion outside this checklist.

Acceptance: completion view shows only done tasks; search/area scoped removal leaves hidden tasks and cumulative undo restores status. Desktop/mobile route verification required; no score promotion. Next: edit a saved task's area/text and export a checklist snapshot.

## External references

- [Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb)
- [Todoist completed tasks](https://www.todoist.com/help/todoist/features/view-completed-tasks-in-todoist-J19h2s)
- [Vikunja filters](https://vikunja.io/help/filters/)

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.

## 2026-12-28 corrective checklist workflows

Existing Todoist/Vikunja completion and filter references remain adequate; no new dependency or source reuse. Source inspection showed no way to correct a task's name/area without deleting it and losing completion state; individual trash actions also bypassed the existing bulk removal recovery. Add inline editing preserving completion, and include individual deletes in the existing cumulative undo. `e2e/dec28-life.spec.ts` covers editing a completed task, individual removal, recovery and reload. Next: compare area management workflows. Maturity unchanged.

## 2026-12-31 Portable filtered checklist and ordered recovery

Existing Todoist completed-task and Vikunja filters/task model references suffice. The pinned Vikunja AGPL-3.0 repository above remains reference-only; no transferred code/dependencies and backend adoption is unnecessary. Export precisely the visible area/search/completion scope as formula-safe CSV including status, rather than losing the checklist when moving to another environment. Remove-completed and single deletion now capture order/identity, and undo restores previous positions and status without clobbering later additions. Reuse localListUndo. Next: structured import and area-level workflows remain limited.

Verification: source inspection and focused internal model regressions in `apps/lycium-web/src/components/Utilities/dec31LifeModel.test.ts` and `localListUndo.test.ts` (7 tests passing locally in the combined slice). Dedicated direct-route acceptance in `apps/lycium-web/e2e/dec31-life.spec.ts`; combined desktop/mobile browser checks and deployment verification pending. No maturity promotion or production claim.
