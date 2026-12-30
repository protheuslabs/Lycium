---
tool: family-organizer
name: "Family Organizer"
classification: utility
subject: "General"
route: /utilities/family-organizer
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# Family Organizer

## 2026-12-16 utility follow-up

Inline editing of title, assignee and category preserves completion. Storage waits for initial load.

[Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb) (AGPL-3.0) is a reference for task editing. Reference only, with no upstream code copied.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.

## 2026-12-26 reference-guided pass

Filter list by category and pending/completed status; undo removal of multiple records within the session. Restore the saved completion and assignee, not a duplicate placeholder.

Reference workflow evidence (first-party documentation, reviewed Dec 26): [Cozi to-do lists](https://www.cozi.com/getting-started-with-cozi-to-do-lists/) documents categorization and owner grouping; [Todoist task guidance](https://www.todoist.com/help/todoist/features/introduction-to-tasks-080OAXric) documents undo completion and the irrecoverability of deleting a task. Lycium makes removal recoverable without shared accounts.

Open-source implementation decision: Vikunja reference remains pinned above; only local state operations needed. Existing local React components and storage formats retained; no new dependencies or licensing obligations.

Acceptance: all 10 desktop/mobile cases in `e2e/dec26-household.spec.ts` passed using minified React component fixtures (not native routes). Combined build, hosted CI, actual route and production verification pending. No maturity promotion.

## External references

- [Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb)
- [Cozi to-do lists](https://www.cozi.com/getting-started-with-cozi-to-do-lists/)
- [Todoist task guidance](https://www.todoist.com/help/todoist/features/introduction-to-tasks-080OAXric)

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.


## 2026-12-30 workflow correction

Restore removed rows in reverse removal order using stable neighbor IDs, instead of prepending them in deletion order. Later additions and completion remain intact; Cozi and Todoist grouping/completion references remain applicable.

Reference coverage reviewed against the existing product documentation and source evidence; no new dependency, source adoption or license obligation. Local React state and existing portable export paths reused. Acceptance: targeted deterministic local-list tests and desktop/mobile cases in `e2e/dec30-life.spec.ts`; full combined and production verification pending. No score or maturity promotion. Next: inspect remaining workflows and independent accessibility evidence.
