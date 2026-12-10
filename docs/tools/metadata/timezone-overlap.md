---
tool: timezone-overlap
name: "Timezone Overlap Finder"
classification: utility
subject: "Study & Teaching"
route: /utilities/timezone-overlap
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Timezone Overlap Finder

## Purpose and users

Helps remote student groups, clubs, and distributed teammates compare 2–6 IANA timezones, set local availability hours, identify mutual overlap windows, and copy formatted meeting times.

## External references

- [MDN Web Docs: Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat) — Native IANA timezone resolution and DST-aware local hour formatting.

## Verified baseline

- Implemented overlap calculation and slot grouping in `apps/lycium-web/src/components/Utilities/timezoneOverlapModel.ts`.
- Added 24-hour comparison matrix and member editor in `apps/lycium-web/src/components/Utilities/TimezoneOverlapUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/timezoneOverlapModel.test.ts`

## Next review

Inspect responsive table scroll and mobile layout at 375px viewport.
