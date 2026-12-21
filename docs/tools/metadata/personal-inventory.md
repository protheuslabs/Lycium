---
tool: personal-inventory
name: "Personal Inventory"
classification: utility
subject: "General"
route: /utilities/personal-inventory
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Personal Inventory

## Purpose and users

Track personal belongings, estimated value, and warranty expiration locally.

## 2026-12-15 scoped refinement

Added a formula-safe CSV export of item names, values, and warranty dates. Warranty labels distinguish expired, expiring within 30 days, and later dates using calendar-day comparisons rather than elapsed local milliseconds. Added a concise value/item summary and responsive inventory cards; local-storage writes now wait for initial saved-state loading.

Verification: targeted ESLint exited 0 with the existing storage-hydration `setState` warning; whitespace check passed. Typecheck and browser review remain pending; no tests were run.

## 2026-12-16 utility follow-up

Inline item editing updates value and warranty information. New items use unique IDs.

[Homebox](https://github.com/sysadminsmedia/homebox/tree/caa9de03af9f8d4de3b0f8de982dd279395678bc) (AGPL-3.0) is a reference for editable inventory records. Reference only, with no upstream code copied.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.
