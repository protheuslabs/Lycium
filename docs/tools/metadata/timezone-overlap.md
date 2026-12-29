---
tool: timezone-overlap
name: "Timezone Overlap Finder"
classification: utility
subject: "Study & Teaching"
route: /utilities/timezone-overlap
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Timezone Overlap Finder

## Purpose and users

Helps remote student groups, clubs, and distributed teammates compare 2–6 IANA timezones, set local availability hours, identify mutual overlap windows, and copy formatted meeting times.

## External references

- [timeanddate Meeting Planner](https://www.timeanddate.com/worldclock/meeting-help.html) (competitive benchmark): meeting conversions and copied local times depend on the selected date.
- [World Time Buddy](https://www.worldtimebuddy.com/) (workflow reference): compare local hours and share a chosen range with participants.

- [MDN Web Docs: Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat) — Native IANA timezone resolution and DST-aware local hour formatting.

## Verified baseline

- Implemented overlap calculation and slot grouping in `apps/lycium-web/src/components/Utilities/timezoneOverlapModel.ts`.
- Added 24-hour comparison matrix and member editor in `apps/lycium-web/src/components/Utilities/TimezoneOverlapUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/timezoneOverlapModel.test.ts`

## Next review

Inspect responsive table scroll and mobile layout at 375px viewport.

## 2026-12-12 improvement pass

Invalid dates and hours now get corrective feedback instead of a fabricated midnight or no-overlap result. Shared results distinguish UTC date and local weekday at both endpoints, and label hourly start times as such. No persistence, network calls, or calendar integration added. Next: independently verify DST and half-hour scheduling workflows; parity unassessed.

Verification: standalone and Quick Tools on desktop Chromium/light and Pixel 7 Chromium/dark; TypeScript and static export passed. This is scoped workflow evidence, not an independent maturity evaluation.

## 2026-12-15 scoped refinement

All valid IANA time-zone IDs can now be entered, with common zones suggested; invalid text is rejected rather than silently calculated as UTC. Participant controls have a responsive card layout with explicit local-availability labels. Targeted ESLint and whitespace checks pass; typecheck and rendered review remain pending because the local Next compile stalled and browser transport closed.

## 2026-12-16 utility follow-up

A compact preset sets all participants to 9–5 while retaining their time zones.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.

## 2026-12-24 correctness pass

Verified Kolkata 17:30 was eligible for a 09:00–17:00 window because only the local hour was compared. Existing Intl conversion now compares local minutes to inclusive exact-hour endpoints, including overnight windows; UTC-hour sampling and DST calculation remain unchanged. Existing timeanddate and World Time Buddy references remain applicable. Next: independently test DST and finer-grained start selection.

Verification: three new scoped production-mode component workflows failed on exact main a3c1c7c and passed on the candidate in Chromium desktop and Pixel 7 (6/6); 10 targeted model tests and scoped strict TypeScript passed. Full application build and standalone/Quick Tools hosted checks pending; no maturity promotion.

## 2026-12-29 bounded workflow correction

World Time Buddy/timeanddate existing workflow references: compare and share a definite UTC reference alongside local times. Include explicit first/last eligible UTC start in summary and clipboard, not inferred UTC from participant local labels. Hourly sampling remains unchanged.

Implementation: native existing components and storage/model patterns; retained reference-only research, no upstream code copied, new dependency, or maturity/score change. Evidence: source inspection and dedicated browser regression in `e2e/dec29-business.spec.ts`; full integrated verification pending.
