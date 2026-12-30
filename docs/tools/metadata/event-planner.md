---
tool: event-planner
name: "Event Planner"
classification: utility
subject: "General"
route: /utilities/event-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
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

## External references

- [Google Calendar](https://support.google.com/calendar/answer/37135) — Help documents Yes, No and Maybe invitation replies.
- [Outlook](https://support.microsoft.com/en-us/outlook/attendees-can-see-others-responses-to-a-meeting-invitation) — Help documents organizers seeing accepted, tentative and declined responses.

First-party documentation reviewed 2026-12-25; no signed-in reference session or code/assets copied.

## 2026-12-25 reference-backed workflow refinement

**Tentative event attendance.** The existing RSVP filter offered Maybe, but the editor could not set it. Add a genuine distinct tentative status, count it separately from confirmed attendance and maintain it in the existing guest filter, storage and Markdown export. Local tracking only, no invitations are sent.

Verification: scoped minified React production-mode component workflows on Desktop Chromium and Pixel 7; route regression added in `apps/lycium-web/e2e/dec25-planning-parity.spec.ts`. Focused model tests and strict scoped TypeScript pass. Full app CI, standalone/Quick Tools integration and production deployment checks remain pending; maturity unchanged. Next: verify actual deployed workflow on both profiles.


## 2026-12-30 workflow correction

Unicode event names previously yielded an empty ASCII-only filename; preserve readable Unicode and fallback for punctuation-only titles. Add single-step undo of task or guest removal with completion, RSVP and order intact. Existing Google Calendar/Outlook attendance references support accurate attendance state.

Reference coverage reviewed against the existing product documentation and source evidence; no new dependency, source adoption or license obligation. Local React state and existing portable export paths reused. Acceptance: targeted deterministic local-list tests and desktop/mobile cases in `e2e/dec30-life.spec.ts`; full combined and production verification pending. No score or maturity promotion. Next: inspect remaining workflows and independent accessibility evidence.

Integrated desktop browser regression uncovered a real compact-workspace interaction defect: viewport-only breakpoints kept two event panels inside the approximately 312 px utility card, occluding task delete controls. Switch to container-relative layout and permit narrow row actions to wrap; verify actual pointer-driven undo with the unchanged browser test (not forced clicks). Combined rebuild/retest pending.
