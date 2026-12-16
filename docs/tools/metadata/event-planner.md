---
tool: event-planner
name: "Event Planner"
classification: utility
subject: "General"
route: /utilities/event-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Event Planner

## Purpose and users

Plan an event with a date, task checklist, guest list, and RSVP status saved in local browser storage.

## 2026-12-15 scoped refinement

Added Markdown event-plan export containing date, task completion, and guest RSVP information. Added task/attendance summaries, accessible labels, and a responsive Lycium-themed layout for settings, checklist, and guest management. Persistence waits for saved event state to load.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 planner editing refinement

Added inline task and guest editing with compact controls. Edits preserve task completion and guest RSVP status.

Verification includes deterministic edit validation and desktop/mobile browser persistence checks.
