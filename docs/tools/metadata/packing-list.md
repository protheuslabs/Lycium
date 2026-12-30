---
tool: packing-list
name: "Packing List"
classification: utility
subject: "General"
route: /utilities/packing-list
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# Packing List

## Purpose and users

Create reusable browser-local packing checklists for trips and campus days.

## Verified baseline

- Template items and custom items are stored in `lycium-packing-list-v1` in `apps/lycium-web/src/components/Utilities/PackingListUtility.tsx`.
- Existing checklist state is read before writes after this refinement; template actions add only missing entries and retain existing packed state.

## 2026-12-15 scoped refinement

Template selection now merges missing template items into the active checklist rather than replacing user-entered items. Local-storage hydration is guarded to avoid an initial empty render overwriting a saved checklist. The checklist has a labeled progress indicator, accessible packed toggle state, and more legible responsive rows.

Verification: targeted ESLint exited 0 with the existing hydration `setState` warning; whitespace check passed. Rendered browser review and full typecheck have not been performed.

## 2026-12-16 planner follow-up

Added inline item renaming that preserves packed status. Compact edit controls keep the checklist usable in narrow layouts.

Reference-only comparison with [Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), AGPL-3.0. Its editable task workflow informs the inline edit choice. No code reused.

Verification: targeted desktop/mobile browser checks cover the updated workflow.

## 2026-12-26 reference-guided pass

Filter packed and unpacked items independently; undo unpack-all while preserving newly added or subsequently changed check-off states.

Reference workflow evidence (first-party documentation, reviewed Dec 26): [PackPoint](https://www.packpnt.com/) documents checked-off items and trip list customization; [Cozi shopping lists](https://www.cozi.com/getting-started-with-cozi-shopping-lists/) documents resetting reusable lists. Both inform a reversible reset and focused checklist.

Open-source implementation decision: Vikunja reference above remains relevant to checklist state; no code imported. Existing local React components and storage formats retained; no new dependencies or licensing obligations.

Acceptance: all 10 desktop/mobile cases in `e2e/dec26-household.spec.ts` passed using minified React component fixtures (not native routes). Combined build, hosted CI, actual route and production verification pending. No maturity promotion.

## External references

- [Vikunja](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb) — technical/workflow reference; [task documentation](https://vikunja.io/help/tasks/) reviewed 2026-12-27 describes task checklists and labels. Preserve item-level completion on template merge.
- [PackPoint](https://www.packpnt.com/) — competitive workflow, reviewed 2026-12-27: trip length, weather and activity-driven lists suggest editable reusable templates; retain local custom packed state.
- [Cozi shopping lists](https://www.cozi.com/getting-started-with-cozi-shopping-lists/) — workflow, reviewed 2026-12-27: organized checklists and master lists suggest reusable category headings without assuming shared accounts.

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.


## 2026-12-30 workflow correction

Add individual removal undo preserving original record identity, position and packed state, and retire deleted IDs from reset undo. Existing PackPoint and Cozi reusable checklist references inform recovery.

Reference coverage reviewed against the existing product documentation and source evidence; no new dependency, source adoption or license obligation. Local React state and existing portable export paths reused. Acceptance: targeted deterministic local-list tests and desktop/mobile cases in `e2e/dec30-life.spec.ts`; full combined and production verification pending. No score or maturity promotion. Next: inspect remaining workflows and independent accessibility evidence.
