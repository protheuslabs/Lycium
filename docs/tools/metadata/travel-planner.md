---
tool: travel-planner
name: "Travel Planner"
classification: utility
subject: "General"
route: /utilities/travel-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Travel Planner

## Purpose and users

Organize a named trip itinerary with day labels, activities, locations, and confirmation notes in local browser storage.

## Verified baseline

- Existing itinerary records use the `lycium_travel_planner_v1` local-storage key in `apps/lycium-web/src/components/Utilities/TravelPlannerUtility.tsx`.
- Trip state loads before persistence writes after this refinement, preventing initial state from replacing a saved trip.

## 2026-12-15 scoped refinement

Added a Markdown itinerary download that preserves trip name, stop order, day labels, locations, and notes. Replaced one-off Tailwind visual styling with Lycium theme tokens and consistent form, itinerary, and empty states; added accessible field names and responsive stop cards.

Verification: targeted ESLint exited 0 with the existing hydration `setState` warning; whitespace check passed. Rendered browser review and full typecheck have not been performed.

## 2026-12-26 focused workflow refinement

- Competitive workflow: [TripIt edit plan](https://help.tripit.com/en/support/solutions/articles/103000063279-edit-trip-itinerary-in-the-tripit-website) uses explicit edit/save per existing plan; [Wanderlog trip planner](https://wanderlog.com/blog/2024/10/14/is-there-a-free-trip-planner/) describes moving stops between days and notes. Lycium previously required deletion and re-entry for both changes.
- Implemented edit/cancel of stop details preserving its identity; explicit keyboard/touch-accessible order controls preserve the new sequence in export and storage. Map integration remains out of scope.

Sources reviewed via first-party documentation; no direct competitor interface test or maturity promotion. Existing browser-local state pattern and native controls reused. Deterministic end-to-end coverage added in `e2e/dec26-planning-personal.spec.ts`; all five workflows plus populated-layout width checks passed in a minified component fixture on desktop Chromium and Pixel 7 (12 total checks). Screenshots inspected; minor control sizing/order refinements made and rerun passed. Full route, theme, embedding, CI, and live production verification remain pending integrated runner.

## External references

- [TripIt edit plan](https://help.tripit.com/en/support/solutions/articles/103000063279-edit-trip-itinerary-in-the-tripit-website)
- [Wanderlog trip planner](https://wanderlog.com/blog/2024/10/14/is-there-a-free-trip-planner/)

- [Tripsy](https://tripsy.app/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Organizes flights, stays, activities and routes in a consolidated itinerary; compare leg grouping and clearly typed itinerary entries.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.


## 2026-12-29 workflow refinement

Recover the most recently removed itinerary stop at its former position with notes and identity intact; keep Unicode trip names in downloaded Markdown filenames, with a safe descriptive fallback for punctuation-only names. Existing TripIt/Wanderlog/Tripsy documented itinerary workflows and pinned Vikunja reference inform itinerary integrity; no code imported. Route acceptance in e2e/dec29-life.spec.ts. Remaining: typed stops and map integration.

Quality dimensions: functional completeness, reliability, UI/UX. Existing reference coverage and local-only storage/privacy retained; no maturity change. Integrated desktop/mobile and production verification pending.


## 2027-01-02 bounded workflow refinement

- Reference-driven selection: TripIt/Wanderlog/Tripsy documented itinerary workflows and existing Vikunja reference-only list/edit implementation. No new external dependency or external source copied; use existing browser-local state, shared search/recovery helpers and data model. Existing upstream implementation evidence remains reference-only, not a licensing or parity claim.
- Improvement: Find itinerary stops by combined day, title, location and confirmation-note terms rather than manually scanning the full list. Match counts and clearing the search make the focused view reversible; reorder uses original full-list positions and export still includes all itinerary stops.
- User verification: dedicated actual route acceptance in `apps/lycium-web/e2e/jan2-life.spec.ts`; targeted deterministic life/goal/habit/reading/journal model tests passed (24/24). Integrated desktop/mobile, CI and live acceptance pending release. No quality score, maturity, visibility, or storage contract change.
- Remaining: Maps, booking-provider integration and typed leg metadata remain out of scope.
