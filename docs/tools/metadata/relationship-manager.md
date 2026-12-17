---
tool: relationship-manager
name: "Relationship Manager"
classification: utility
subject: "General"
route: /utilities/relationship-manager
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Relationship Manager

## Purpose and users

Keep a private browser-local contact list with relationship, last check-in, and notes.

## 2026-12-15 scoped refinement

Added formula-safe CSV export of contact records. Check-in dates now use local calendar dates. Local persistence waits for saved data to load, and cards/form inputs use responsive Lycium theme styles with accessible labels.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and rendered review remain pending; no tests were run.

## 2026-12-16 utility follow-up

Compact contact editing updates names, relationships and notes without changing check-in dates.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.
