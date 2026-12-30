---
tool: workload-planner
name: "Workload Planner"
classification: utility
subject: "Study & Teaching"
route: /utilities/workload-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-30
---

# Workload Planner

## Purpose and users

Compare weekly commitments with daily available hours to identify overloaded days.

## 2026-12-15 scoped refinement

Commitment hours can now be edited in place, and new entries are constrained to 0.25–24 hours. Daily capacity is clamped to 1–24 hours. Local-storage writes wait for hydration to preserve saved schedules. The summary, daily load bars, commitment rows, and form now use responsive Lycium theme styling.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-26 focused workflow refinement

- Competitive workflow: [Float custom workdays](https://support.float.com/en/articles/28934-individual-custom-hours-and-workdays) documents different daily availability; [Asana workload](https://help.asana.com/s/article/portfolio-workload-and-universal-workload?language=id) documents rescheduling tasks and effort capacity. Lycium formerly offered one capacity and no rescheduling.
- Implemented move-to-day controls preserving commitment identity and hours; per-day capacity including zero with blank restoring default. Progress bars expose actual hours and bounded percentages. No team functionality or dependency.

Sources reviewed via first-party documentation; no direct competitor interface test or maturity promotion. Existing browser-local state pattern and native controls reused. Deterministic end-to-end coverage added in `e2e/dec26-planning-personal.spec.ts`; all five workflows plus populated-layout width checks passed in a minified component fixture on desktop Chromium and Pixel 7 (12 total checks). Screenshots inspected; minor control sizing/order refinements made and rerun passed. Full route, theme, embedding, CI, and live production verification remain pending integrated runner.

## External references

- [Float custom workdays](https://support.float.com/en/articles/28934-individual-custom-hours-and-workdays)
- [Asana workload](https://help.asana.com/s/article/portfolio-workload-and-universal-workload?language=id)

- [Resource Guru](https://resourceguruapp.com/features/capacity-planning-software) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Capacity planning compares scheduled workload with available resources; benchmark overload highlighting and remaining capacity without team-account dependencies.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.

## 2026-12-30 scoped workflow pass

Rename an existing commitment while preserving its scheduled day, hours, ID and browser-local persistence; blank names cannot be saved. Float and Asana workload editing workflow; no team sync. Existing internal download/state primitives reused; references reviewed previously via first-party documentation, no new competitor hands-on claim, new dependencies or upstream code copied. Added targeted desktop/mobile synthetic acceptance in `e2e/dec30-business.spec.ts`; shared model tests in `dec30BusinessModel.test.ts`. Integrated build and release verification pending; no rating or maturity promotion.
