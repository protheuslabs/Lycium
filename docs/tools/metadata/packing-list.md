---
tool: packing-list
name: "Packing List"
classification: utility
subject: "General"
route: /utilities/packing-list
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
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
