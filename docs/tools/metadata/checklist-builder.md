---
tool: checklist-builder
name: "Checklist Builder"
classification: utility
subject: "Study & Teaching"
route: /utilities/checklist-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# Checklist Builder

## External references

- [Miro checklist template](https://miro.com/templates/checklist/) (workflow; first-party page reviewed 2026-12-27, not executed). Reusable checklist structure; consider explicit template versus existing-list insertion and visible section organization.

- [Todoist bulk task creation](https://www.todoist.com/help/todoist/features/add-or-manage-multiple-tasks-in-todoist-PcPoskdUp) (workflow): one task per pasted line. Keep the current local list and stable IDs.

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


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: Move up/down under search or completion filtering previously swapped adjacent hidden tasks. Reorder visible tasks across their existing slots without moving hidden entries. Add bounded multiline paste (200 nonblank lines) preserving existing items.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

Reuse existing UtilityListSearch and local list mutation. No source code copied or new dependency; desktop/mobile paste and filter states remain distinct.


## 2026-12-30 workflow correction

Make uncheck-all reversible while preserving later individual toggles and additions; Apple Notes and Todoist checklist reuse references inform the reset workflow.

Reference coverage reviewed against the existing product documentation and source evidence; no new dependency, source adoption or license obligation. Local React state and existing portable export paths reused. Acceptance: targeted deterministic local-list tests and desktop/mobile cases in `e2e/dec30-life.spec.ts`; full combined and production verification pending. No score or maturity promotion. Next: inspect remaining workflows and independent accessibility evidence.
