---
tool: personal-inventory
name: "Personal Inventory"
classification: utility
subject: "General"
route: /utilities/personal-inventory
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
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

## 2026-12-26 reference-guided pass

Require real nonnegative cent-precision values when adding/editing (rather than silently converting a blank to zero), permit explicit zero, and filter expired, expiring, later or missing warranties.

Reference workflow evidence (first-party documentation, reviewed Dec 26): [Sortly alerts](https://www.sortly.com/features/alerts/) documents tracking warranty dates and approaching expiry. Homebox reference above informs editable inventory records. Lycium filters actionable warranty records locally rather than promising alerts.

Open-source implementation decision: Homebox reference remains pinned above; no code imported. Existing local React components and storage formats retained; no new dependencies or licensing obligations.

Acceptance: all 10 desktop/mobile cases in `e2e/dec26-household.spec.ts` passed using minified React component fixtures (not native routes). Combined build, hosted CI, actual route and production verification pending. No maturity promotion.

## External references

- [Homebox](https://github.com/sysadminsmedia/homebox/tree/caa9de03af9f8d4de3b0f8de982dd279395678bc) — competitive/reference implementation; [upstream product README](https://github.com/sysadminsmedia/homebox) reviewed 2026-12-27 describes a home-focused inventory, custom fields and backup-friendly storage. Keep local item details and portable exports.
- [Sortly alerts](https://www.sortly.com/features/alerts/) — workflow reference for due-status visibility; [product overview](https://www.sortly.com/) reviewed 2026-12-27 shows mobile item details. Use readable warranty status in the local list without promising notifications.


## 2026-12-30 workflow correction

Clear the previous warranty date after creating a new item; unrelated items no longer silently inherit the previous warranty. Existing Homebox and Sortly item-specific records inform the correction.

Reference coverage reviewed against the existing product documentation and source evidence; no new dependency, source adoption or license obligation. Local React state and existing portable export paths reused. Acceptance: targeted deterministic local-list tests and desktop/mobile cases in `e2e/dec30-life.spec.ts`; full combined and production verification pending. No score or maturity promotion. Next: inspect remaining workflows and independent accessibility evidence.
