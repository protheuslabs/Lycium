---
tool: checklist-builder
name: "Checklist Builder"
classification: utility
subject: "Study & Teaching"
route: /utilities/checklist-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Checklist Builder

## External references

- [Apple Notes checklists](https://support.apple.com/en-sg/102296) (workflow benchmark): per-item completion and reuse via uncheck-all; preserve completion in both touch and keyboard workflows.
- [Todoist task workflows](https://www.todoist.com/help/todoist/features/introduction-to-tasks-080OAXric) (competitive benchmark): task duplication/composition adds work without discarding existing tasks; use non-destructive template insertion.

Sources checked 2026-12-11 through first-party documentation or public pages. Competitor accessibility, mobile experience, privacy, and relative performance were not independently evaluated.

## Improvement history

- 2026-12-11: Applying a template replaced the user’s entire checklist. Templates now append; toggles expose their persistent pressed state and completion counts are announced. Existing lists remain browser-local.
- 2026-12-15: Added inline item renaming and a visible completion bar with a live completed-item count. Changes use the existing local list format. Targeted ESLint completed with an existing React hydration-state warning; full typecheck and rendered review are pending because the local dev server stalled during compile and the browser transport closed.

## Next review

Evaluate a portable checklist format after the core workflow review. No competitive parity or numerical quality rating assigned by this pass. Verify remaining visual, performance and interoperability requirements before deciding maturity.

### Quality dimensions and limits

Reliability, accessibility, and usability. Checklist items remain in browser storage; this pass adds no network request. Export, independent screen-reader review and load performance remain unverified. No competitive parity assigned.

## 2026-12-16 compact workflow follow-up

Added completion filters, accessible item reordering and undo for the most recent removal.

TypeScript and targeted tests checked. Picker grouping and checklist filtering were verified in the local browser; other browser interactions remain pending.
