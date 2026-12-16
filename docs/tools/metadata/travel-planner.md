---
tool: travel-planner
name: "Travel Planner"
classification: utility
subject: "General"
route: /utilities/travel-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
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
